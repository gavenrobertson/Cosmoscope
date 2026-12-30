import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { sunFrom } from "../lib/mars";
import { cssMs } from "../lib/duration";
import { tokenColor } from "../lib/oklch";
import { motion } from "../scene/motion";
import { easeInOut } from "../scene/flight";
import { displayTime, subscribe } from "../state/store";
import { rover } from "./Follow";
import { leanMap, Shadows, stopOn, type Ground } from "./ground";
import { solShown } from "./time";

/** Every how many points a tile is drawn, near to far, and how far away each begins, in km. */
const STRIDES = [1, 2, 5], FROM = [0, 6, 13];
/** Quads along a tile's side: 2 km of ground on either map. */
const tileOf = (g: Ground) => (g.cols > 600 ? 100 : 50);

const vertex = /* glsl */ `
  uniform vec2 uHalf;
  varying vec2 vUv;
  varying vec3 vAt;
  void main() {
    vUv = position.xz / (2.0 * uHalf) + 0.5;
    vAt = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;

// The dust in the air, seen along a direction: from the far ground up past the horizon, gone a little way above it, and
// gone where the camera looks steeply down past the map's edge. The sky is drawn with it, and so is the far ground, so the two meet softly.
const AIR = /* glsl */ `
  uniform vec3 uTint, uFloor, uSun;
  uniform float uIn;
  const float DEEP = 5.0; // km: how far up the dust thins to about a third
  vec3 air(vec3 to) {
    float day = smoothstep(-0.12, 0.10, uSun.y), e = to.y;
    float glow = 0.12 * pow(max(dot(to, uSun), 0.0), 6.0);
    vec3 dust = mix(uTint, vec3(dot(uTint, vec3(0.2126, 0.7152, 0.0722))), 0.3);
    return dust * (0.26 + glow) * day * exp(-max(cameraPosition.y - 1.0, 0.0) / DEEP) * (e > 0.0 ? exp(-e / 0.09) : 1.0 - smoothstep(0.16, 0.5, -e));
  }`;
const skyVertex = /* glsl */ `
  varying vec3 vTo;
  void main() {
    vTo = position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  }`;
const skyFragment = /* glsl */ `
  ${AIR}
  varying vec3 vTo;
  void main() {
    gl_FragColor = vec4(air(normalize(vTo)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(uFloor, max(gl_FragColor.rgb, uFloor), uIn);
  }`;

// The Sun, softened by the sky's own light: Mars's air is dusty, so its shadows are never black. Lit as a camera there
// would be: it opens up as the Sun gets low. At night a faint even light from above keeps the ground readable.
const fragment = /* glsl */ `
  uniform sampler2D uPicture, uLean, uShadow;
  uniform vec2 uHalf;
  ${AIR}
  varying vec2 vUv;
  varying vec3 vAt;
  const vec3 NIGHT = vec3(-0.42, 0.78, -0.46);
  void main() {
    vec2 lean = texture2D(uLean, vUv).rg;
    vec3 n = vec3(lean.x, sqrt(max(0.0, 1.0 - dot(lean, lean))), lean.y);
    float ground = pow(texture2D(uPicture, vUv).r, 2.2);
    float up = max(uSun.y, 0.0), day = smoothstep(-0.12, 0.06, uSun.y);
    float direct = max(dot(n, uSun), 0.0) * texture2D(uShadow, vUv).r * smoothstep(0.0, 0.08, uSun.y);
    float sky = (0.10 + 0.22 * sqrt(up)) * (0.6 + 0.4 * n.y);
    float open = 1.0 / (0.16 + 0.84 * up);
    float light = mix(0.4 * max(dot(n, NIGHT), 0.0), (direct + sky) * min(open, 3.0), day);
    vec3 to = vAt - cameraPosition;
    float far = length(to), down = max(0.02, -to.y / far);
    vec2 inside = smoothstep(vec2(0.05), vec2(2.4), uHalf - abs(vAt.xz));
    float dusty = DEEP / down * (1.0 - exp(-far * down / DEEP)); // km of the way that's through the dust
    // The map ends in the dusty distance, a mile and a bit inside its edge, not in a cliff.
    float seen = exp(-dusty / 45.0) * inside.x * inside.y;
    gl_FragColor = vec4(mix(air(to / far), uTint * ground * light * 1.55, seen), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(uFloor, max(gl_FragColor.rgb, uFloor), uIn);
  }`;

/** Points of one tile, then the same edge again further down, so no gap shows beside a tile drawn with fewer points. */
function tile(g: Ground, i0: number, j0: number, n: number) {
  const m = n + 1, p = new Float32Array((m * m + 4 * m) * 3);
  let k = 0;
  const put = (i: number, j: number, down: number) => {
    const c = Math.min(i0 + i, g.cols - 1), r = Math.min(j0 + j, g.rows - 1);
    p[k++] = (c + 0.5) * g.dx - g.halfX; p[k++] = g.h[r * g.cols + c] - down; p[k++] = (r + 0.5) * g.dz - g.halfZ;
  };
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) put(i, j, 0);
  for (let i = 0; i < m; i++) put(i, 0, 0.1);
  for (let i = 0; i < m; i++) put(i, n, 0.1);
  for (let j = 0; j < m; j++) put(0, j, 0.1);
  for (let j = 0; j < m; j++) put(n, j, 0.1);
  return new THREE.BufferAttribute(p, 3);
}
function index(n: number, s: number) {
  const m = n + 1, out: number[] = [];
  for (let j = 0; j < n; j += s) for (let i = 0; i < n; i += s) {
    const a = j * m + i, b = a + s, c = a + s * m, d = c + s;
    out.push(a, c, b, b, c, d);
  }
  const edge = (e: number, at: (t: number) => number, flip: boolean) => {
    for (let t = 0; t < n; t += s) {
      const a = at(t), b = at(t + s), c = m * m + e * m + t, d = c + s;
      if (flip) out.push(a, b, c, b, d, c); else out.push(a, c, b, b, c, d);
    }
  };
  edge(0, (t) => t, true); edge(1, (t) => n * m + t, false); edge(2, (t) => t * m, false); edge(3, (t) => t * m + n, true);
  return new THREE.BufferAttribute(new Uint16Array(out), 1);
}

/** The ground, lit from where the Sun is there at the time on the clock. */
export function Terrain({ ground, onShown }: { ground: Ground; onShown: () => void }) {
  const gl = useThree((s) => s.gl), invalidate = useThree((s) => s.invalidate);
  const { group, tiles, material, shadows, sky } = useMemo(() => {
    const n = tileOf(ground), group = new THREE.Group(), shadows = new Shadows(ground);
    const mipmaps = gl.extensions.has("EXT_color_buffer_float") || gl.extensions.has("EXT_color_buffer_half_float");
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment,
      uniforms: {
        uPicture: { value: ground.picture }, uLean: { value: leanMap(ground, mipmaps) }, uShadow: { value: shadows.texture },
        uTint: { value: tokenColor("--scene-mars") }, uFloor: { value: tokenColor("--bg").convertLinearToSRGB() },
        uSun: { value: new THREE.Vector3(0, 1, 0) }, uHalf: { value: new THREE.Vector2(ground.halfX, ground.halfZ) }, uIn: { value: 0 },
      },
    });
    const { uTint, uFloor, uSun, uIn } = material.uniforms;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 48), new THREE.ShaderMaterial({ vertexShader: skyVertex, fragmentShader: skyFragment, uniforms: { uTint, uFloor, uSun, uIn }, side: THREE.BackSide, depthTest: false, depthWrite: false }));
    sky.frustumCulled = false;
    sky.renderOrder = -1;
    group.add(sky);
    const lods = STRIDES.map((s) => index(n, s)), tiles: { mesh: THREE.Mesh; sphere: THREE.Sphere; lods: THREE.BufferGeometry[] }[] = [];
    for (let j = 0; j < ground.rows - 1; j += n) for (let i = 0; i < ground.cols - 1; i += n) {
      const at = tile(ground, i, j, n);
      const all = lods.map((x) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", at); q.setIndex(x); return q; });
      all[0].computeBoundingSphere();
      for (const q of all) q.boundingSphere = all[0].boundingSphere;
      const mesh = new THREE.Mesh(all[0], material);
      group.add(mesh);
      tiles.push({ mesh, sphere: all[0].boundingSphere!, lods: all });
    }
    return { group, tiles, material, shadows, sky };
  }, [ground, gl]);

  // Where the Sun was at the rover at the time on the clock. It moves a quarter of a degree a minute there, as here.
  useEffect(() => {
    const was = new THREE.Vector3(), to = new THREE.Vector3();
    const light = () => {
      const here = stopOn(ground.stops, solShown()), sun = sunFrom(here.lat, here.lon, displayTime());
      if (was.lengthSq() && was.angleTo(to.set(...sun)) < 0.002) return; // a tenth of a degree
      was.set(...sun);
      material.uniforms.uSun.value.copy(was);
      shadows.cast(sun);
      invalidate();
    };
    light();
    const timer = window.setInterval(light, 60000), unsub = subscribe(light);
    return () => { clearInterval(timer); unsub(); };
  }, [ground, material, shadows, invalidate]);

  useEffect(() => () => {
    for (const t of tiles) for (const q of t.lods) q.dispose();
    material.uniforms.uLean.value.dispose();
    shadows.texture.dispose();
    material.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
  }, [tiles, material, shadows, sky]);

  const since = useRef(0);
  useFrame(({ camera }) => {
    for (const t of tiles) {
      const d = Math.max(0, camera.position.distanceTo(t.sphere.center) - t.sphere.radius);
      const at = d > FROM[2] ? 2 : d > FROM[1] ? 1 : 0;
      if (t.mesh.geometry !== t.lods[at]) t.mesh.geometry = t.lods[at];
    }
    const u = material.uniforms.uIn;
    if (u.value < 1) {
      since.current ||= performance.now();
      const k = motion.reduced ? 1 : Math.min(1, (performance.now() - since.current) / cssMs("--dur-reveal", 900));
      if (u.value === 0) onShown();
      u.value = Math.max(0.001, easeInOut(k));
      invalidate();
    }
    rover.groundIn = u.value;
  });
  return <primitive object={group} />;
}
