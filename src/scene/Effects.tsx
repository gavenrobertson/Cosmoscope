import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { tokenColor } from "../lib/oklch";
import { exposure } from "./exposure";

// The darkest the frame gets is --bg (DESIGN.md: the page and 3D clear color; no pure black).
// Applied after tone mapping and sRGB encoding, so the sky matches the page's near-black exactly.
// It's added to the output pass's own shader rather than run as a pass of its own: one full-screen
// pass fewer, and the output pass can draw straight to the screen.
function outputWithFloor() {
  const out = new OutputPass();
  const shader = out.material.fragmentShader;
  const end = shader.lastIndexOf("}");
  out.material.fragmentShader = shader.slice(0, end).replace("varying vec2 vUv;", "uniform vec3 uFloor;\nvarying vec2 vUv;") +
    "  gl_FragColor = vec4(max(gl_FragColor.rgb, uFloor), 1.0);\n}";
  // The token parses to linear RGB; the floor works on encoded values.
  out.uniforms.uFloor = { value: tokenColor("--bg").convertLinearToSRGB() };
  // It draws to the screen, so nothing needs swapping: the scene's target is the only one the
  // composer ever binds, and its second target (a multisampled copy) is never allocated.
  out.needsSwap = false;
  return out;
}

/** Bloom on the Sun only (HDR threshold), then ACES tone mapping, then the --bg floor. Takes over rendering. */
export function Effects() {
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const composer = useMemo(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
    // Multisampled target: without it the composer drops the canvas's antialiasing and limbs stair-step.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: gl.getPixelRatio() >= 2 ? 2 : 4 });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), exposure.bloom, 0.55, 0.92);
    // Drawing the Sun sets this frame's bloom strength (Body.tsx); hand it on before the bloom runs.
    const sync = new Pass();
    sync.needsSwap = false;
    sync.render = () => { bloom.strength = exposure.bloom; };
    c.addPass(sync);
    c.addPass(bloom);
    c.addPass(outputWithFloor());
    return c;
  }, [gl, scene, camera]);
  // Frees the targets and the passes' own (bloom's mip chain). Under StrictMode the composer is
  // reused after this in development; three allocates them again on the next frame.
  useEffect(() => () => {
    for (const p of composer.passes) p.dispose();
    composer.dispose();
  }, [composer]);
  // The canvas's own ratio (Canvas dpr), except while the Sun's disk fills the frame: then at most
  // 1.5, which its cell noise doesn't show and which saves about 40% of the heaviest frame.
  // The composer is sized in whole device pixels (ratio 1), floored like the canvas itself:
  // width × ratio is fractional for many widths (375 × 1.5), and a fractional target size
  // disagrees with the texture WebGL actually allocates.
  const applied = useRef("");
  const resize = (force: boolean) => {
    const r = exposure.sunFills ? Math.min(gl.getPixelRatio(), 1.5) : gl.getPixelRatio();
    const w = Math.max(1, Math.floor(size.width * r)), h = Math.max(1, Math.floor(size.height * r));
    const key = `${w}x${h}`;
    if (!force && key === applied.current) return;
    applied.current = key;
    composer.setPixelRatio(1);
    composer.setSize(w, h);
  };
  useEffect(() => resize(true), [composer, size.width, size.height, dpr]); // dpr: the canvas's ratio changed (browser zoom, another display)
  useFrame(() => {
    resize(false);
    composer.render();
  }, 1);
  return null;
}
