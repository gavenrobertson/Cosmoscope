import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { tokenColor } from "../lib/oklch";
import { exposure } from "./exposure";

// The darkest the frame gets is --bg (DESIGN.md: the page and 3D clear color; no pure black).
// Applied after tone mapping and sRGB encoding, so the sky matches the page's near-black exactly.
const floorShader = {
  uniforms: { tDiffuse: { value: null }, uFloor: { value: new THREE.Color() } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec3 uFloor; varying vec2 vUv;
    void main() { vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(max(c.rgb, uFloor), 1.0); }`,
};

/** Bloom on the Sun only (HDR threshold), then ACES tone mapping, then the --bg floor. Takes over rendering. */
export function Effects() {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
    // Multisampled target: without it the composer drops the canvas's antialiasing and limbs stair-step.
    const dpr = Math.min(window.devicePixelRatio, 2);
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: dpr >= 2 ? 2 : 4 });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), exposure.bloom, 0.55, 0.92);
    // Drawing the Sun sets this frame's bloom strength (Body.tsx); hand it on before the bloom runs.
    const sync = new Pass();
    sync.needsSwap = false;
    sync.render = () => { bloom.strength = exposure.bloom; };
    c.addPass(sync);
    c.addPass(bloom);
    c.addPass(new OutputPass());
    const floor = new ShaderPass(floorShader);
    // The token parses to linear RGB; the pass works on encoded values.
    floor.uniforms.uFloor.value = tokenColor("--bg").convertLinearToSRGB();
    c.addPass(floor);
    return c;
  }, [gl, scene, camera]);
  useEffect(() => {
    composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height]);
  useFrame(() => composer.render(), 1);
  return null;
}
