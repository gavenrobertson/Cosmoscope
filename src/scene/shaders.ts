// Planet materials (docs/plans/planet-detail.md §4). All lighting runs in the body's own
// space, with the Sun far enough away that its rays are parallel across the body.
// Output is linear HDR; OutputPass applies ACES and sRGB.
import * as THREE from "three";
import { motionPhase, motionTime } from "./motion";

export type Shading = "lambert" | "rocky" | "giant" | "earth" | "sun";

export interface PlanetOptions {
  shading: Shading;
  map: THREE.Texture;
  /** Minnaert exponent for gas giants (1 = Lambert; higher darkens the limb). */
  minnaert?: number;
  /** Share of Lommel–Seeliger in rocky shading (0 = Lambert, 1 = pure lunar). */
  lunar?: number;
  /** Saturn: ring radii, in the body's units, and the ring texture, for its shadow on the globe. */
  ring?: { inner: number; outer: number; map: THREE.Texture };
  haze?: [number, number, number];
  /** Jupiter: the bands churn slowly (docs/plans/arrival-and-life.md). */
  flow?: boolean;
  /** Flattening of the globe, already baked into its geometry (Jupiter, Saturn). */
  flat?: number;
}

const SUN = 1.02; // irradiance at the body; matches the previous point light (3.2 / π)
const AMBIENT = 0.006;

const common = /* glsl */ `
  uniform vec3 uLight;   // unit vector to the Sun, body space
  uniform vec3 uCamera;  // camera position, body space
  varying vec3 vPos;
  varying vec2 vUv;
`;

// Gradient noise, fractal sums of it, and cellular (Worley) noise with cells that wander over time.
const noise = /* glsl */ `
  // Hoskins' hash: no sin(), so it stays clean on mobile GPUs however far the clock runs.
  vec3 hash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float gnoise(vec3 p) {
    vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    float n000 = dot(hash3(i) * 2.0 - 1.0, f);
    float n100 = dot(hash3(i + vec3(1, 0, 0)) * 2.0 - 1.0, f - vec3(1, 0, 0));
    float n010 = dot(hash3(i + vec3(0, 1, 0)) * 2.0 - 1.0, f - vec3(0, 1, 0));
    float n110 = dot(hash3(i + vec3(1, 1, 0)) * 2.0 - 1.0, f - vec3(1, 1, 0));
    float n001 = dot(hash3(i + vec3(0, 0, 1)) * 2.0 - 1.0, f - vec3(0, 0, 1));
    float n101 = dot(hash3(i + vec3(1, 0, 1)) * 2.0 - 1.0, f - vec3(1, 0, 1));
    float n011 = dot(hash3(i + vec3(0, 1, 1)) * 2.0 - 1.0, f - vec3(0, 1, 1));
    float n111 = dot(hash3(i + vec3(1, 1, 1)) * 2.0 - 1.0, f - vec3(1, 1, 1));
    return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y), mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
  }
  float fbm(vec3 p) {
    float s = 0.0, a = 0.5;
    for (int k = 0; k < 4; k++) { s += a * gnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return s;
  }
  // One granule layer: a rounded bright cell, brightest in its middle and darkening toward the
  // edge, with a soft dark lane where two cells meet. About -0.55 in a lane to +0.45 at a centre.
  float granule(vec2 w) {
    float lane = smoothstep(0.0, 0.25, w.y - w.x);
    return lane * (1.0 - 0.6 * smoothstep(0.0, 0.75, w.x)) - 0.55;
  }
  // Earth's clouds change shape as they drift: their map is nudged by slowly changing noise.
  // n is a direction in the cloud deck's own frame.
  vec2 cloudWarp(vec3 n, float t) {
    vec3 p = n * 5.0;
    return vec2(gnoise(p + vec3(0.0, 0.0, t * 0.02)), gnoise(p * 1.3 + vec3(4.0, 7.0, t * 0.015))) * vec2(0.004, 0.0025);
  }
  // Distances to the nearest and second-nearest cell centre; centres wander round their home spot
  // over time, each on its own ellipse a·sin t + b·cos t (a, b from the hash). sc = (sin t, cos t),
  // worked out once per pixel rather than per cell; t stays within one turn on the CPU.
  vec2 worley(vec3 p, vec2 sc) {
    vec3 i = floor(p), f = fract(p);
    float d1 = 8.0, d2 = 8.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z));
      vec3 h = hash3(i + g);
      vec3 r = g + 0.5 + 0.4 * ((h * 2.0 - 1.0) * sc.x + (fract(h * 7.31 + 0.27) * 2.0 - 1.0) * sc.y) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
    return vec2(sqrt(d1), sqrt(d2));
  }
  // The same over the 8 cells on the pixel's side of its own cell instead of all 27: for the two
  // finer layers, whose centres keep closer to home (amplitude j) so the smaller search stays exact enough.
  vec2 worley8(vec3 p, vec2 sc, float j) {
    vec3 i = floor(p), f = fract(p), o = step(0.5, f) - 1.0;
    float d1 = 8.0, d2 = 8.0;
    for (int x = 0; x <= 1; x++) for (int y = 0; y <= 1; y++) for (int z = 0; z <= 1; z++) {
      vec3 g = o + vec3(float(x), float(y), float(z));
      vec3 h = hash3(i + g);
      vec3 r = g + 0.5 + j * ((h * 2.0 - 1.0) * sc.x + (fract(h * 7.31 + 0.27) * 2.0 - 1.0) * sc.y) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
    return vec2(sqrt(d1), sqrt(d2));
  }
`;

const vertex = /* glsl */ `
  ${common}
  void main() {
    vPos = position;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const fragment = /* glsl */ `
  ${common}
  ${noise}
  uniform float uTime;
  uniform sampler2D uMap;
  uniform float uAmbient;
  uniform float uSun;
  #ifdef HAS_NORMAL
    uniform sampler2D uNormal;
    uniform float uNormalScale;
  #endif
  #ifdef EARTH
    uniform sampler2D uNight;
    uniform sampler2D uClouds;
    uniform sampler2D uOcean;
    uniform float uHasOcean;
    uniform float uCloudShift; // the cloud deck's drift east, as a fraction of a turn
  #endif
  #ifdef SUN
    uniform vec2 uCellPhase; // the two cell layers' phases, in radians, each within one turn
  #endif
  #ifdef RING_SHADOW
    uniform sampler2D uRing;
    uniform vec2 uRingRadii;
  #endif
  uniform float uMinnaert;
  uniform float uLunar;
  uniform vec3 uHaze;
  uniform float uOblate; // 1 / (1 - flattening)^2: turns a point on the squashed globe into its normal

  void main() {
    vec3 n = normalize(vPos * vec3(1.0, uOblate, 1.0));
    vec3 V = normalize(uCamera - vPos);
    vec3 L = uLight;
    float mu0g = dot(n, L);           // geometric incidence
    float mu = max(dot(n, V), 1e-3);  // emission

    // Tangent frame on the sphere: T east, B north (matches SphereGeometry's UVs).
    vec3 T = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-6, 0.0, 0.0));
    vec3 B = cross(n, T);

    vec3 N = n;
    #ifdef HAS_NORMAL
      vec3 tn = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
      // Fade relief out over the last 3° of latitude: the map's rows converge at the pole and
      // its east slopes (divided by cos lat) turn to noise there, which shows as a starburst.
      tn.xy *= uNormalScale * (1.0 - smoothstep(0.955, 0.99, abs(vUv.y * 2.0 - 1.0)));
      N = normalize(T * tn.x + B * tn.y + n * max(tn.z, 0.05));
    #endif
    // Relief can't light past the geometric terminator.
    float terminator = smoothstep(-0.03, 0.06, mu0g);
    float mu0 = max(dot(N, L), 0.0) * terminator;

    #ifdef FLOW
      // The bands churn: a bounded, slowly changing warp, stronger east–west than north–south,
      // so storms move and turn but never smear apart. Derivatives come from the unwarped UVs,
      // so the wrap at the map's edge doesn't flash a seam.
      vec3 fp = n * 4.0;
      vec2 flow = vec2(gnoise(fp + vec3(0.0, 0.0, uTime * 0.04)), gnoise(fp * 1.3 + vec3(7.0, 3.0, uTime * 0.03)));
      vec2 fuv = vUv + flow * vec2(0.008, 0.003);
      vec3 albedo = textureGrad(uMap, vec2(fract(fuv.x), clamp(fuv.y, 0.0, 1.0)), dFdx(vUv), dFdy(vUv)).rgb;
    #else
      vec3 albedo = texture2D(uMap, vUv).rgb;
    #endif

    #if defined(SUN)
      // A boiling surface: convection cells with dark lanes between them and finer cells inside,
      // carried on a slowly changing current. The cells are far larger than real granules (about
      // 1,000 km) and turn over in seconds, not minutes, so the motion shows. The texture is
      // strongest at the disk's centre and faint at the limb, where the surface is seen edge-on.
      // A layer smaller than a pixel fades out instead of sparkling, and isn't computed at all.
      vec3 q = n * 3.0 + vec3(0.0, 0.0, uTime * 0.02);
      vec3 warp = vec3(gnoise(q), gnoise(q + 5.2), gnoise(q + 9.7));
      float px = length(fwidth(n));
      float f1 = 1.0 - smoothstep(0.25, 0.9, px * 20.0);
      float f2 = 1.0 - smoothstep(0.25, 0.9, px * 56.0);
      float f3 = 1.0 - smoothstep(0.25, 0.9, px * 150.0); // only right up close
      float cells = 0.0, fine = 0.0, finest = 0.0;
      // A small-scale wobble bends the cell edges, so they read as granules, not straight cracks.
      vec3 wob = vec3(1.0, 0.7, -0.5) * gnoise(n * 70.0 + warp);
      vec2 sc1 = vec2(sin(uCellPhase.x), cos(uCellPhase.x)), sc2 = vec2(sin(uCellPhase.y), cos(uCellPhase.y));
      if (f1 > 0.0) cells = granule(worley(n * 20.0 + warp * 1.5 + wob * 0.18, sc1)) * f1;
      // The smaller layers vary brightness inside the cells; they don't draw more lanes. They fill the
      // screen right up close, so they search 8 cells, not 27. Each wanders as far as that search
      // stays exact for what it reads: fine reads only the nearest centre (exact to 0.25), finest
      // also the second (0.2). Less than that and the centres settle into visible rows; the wobble
      // (already worked out for the other layers) bends what rows remain.
      if (f2 > 0.0) fine = (0.5 - smoothstep(0.0, 0.8, worley8(n * 56.0 + warp * 3.0 + wob * 0.25, sc2, 0.25).x)) * f2;
      if (f3 > 0.0) finest = granule(worley8(n * 150.0 + warp * 4.0 + wob * 0.5, sc2, 0.2)) * f3;
      float patches = gnoise(n * 5.0 + warp + uTime * 0.03);
      // Between the cells and the whole disk: broad hotter and cooler ground, and thin bright threads along the
      // folds of a second current, as in photos of the Sun. Only close up: from far off they'd make its glow flicker.
      // Not sunspots: drawn ones would pass for today's real ones.
      float ground = 0.0, threads = 0.0;
      if (f1 > 0.0) {
        ground = fbm(n * 7.0 + warp * 2.2 + vec3(0.0, uTime * 0.012, 0.0)) * f1;
        float fold = 1.0 - abs(gnoise(n * 11.0 + warp * 3.5 + wob * 0.12 - vec3(uTime * 0.015, 0.0, 0.0))) * 2.6;
        threads = pow(max(fold, 0.0), 5.0) * smoothstep(-0.12, 0.3, ground) * f1;
      }
      float heat = clamp(1.5 * ground + 0.4 * threads + 0.07 * cells, -1.0, 1.0) * (0.35 + 0.65 * mu);
      float surface = 1.0 + mu * (0.07 * cells + 0.05 * fine + 0.14 * finest + 0.06 * patches) + 0.75 * heat;
      // The map keeps only a faint trace of its large-scale mottling: its colour and bright
      // patches (up to 2.5x its mean of 0.40) clipped to white and read as a hot spot. The trace is
      // a shift in hue at constant luminance, so the bloom halo doesn't swell and shrink as the Sun turns.
      float m = clamp(dot(albedo, vec3(0.2126, 0.7152, 0.0722)) / 0.40, 0.5, 1.6);
      const vec3 luma = vec3(0.2126, 0.7152, 0.0722); // the bloom pass's weights
      vec3 photosphere = vec3(0.92, 0.3 * (1.0 + 0.12 * (m - 1.0)), 0.05);
      photosphere *= dot(vec3(0.92, 0.3, 0.05), luma) / dot(photosphere, luma);
      // Limb darkening (Eddington); yellow-white at the centre, orange toward the limb.
      float limb = 0.4 + 0.6 * mu;
      vec3 tint = mix(vec3(1.0, 0.6, 0.36), vec3(1.0, 0.9, 0.78), pow(mu, 0.5));
      // Close up, stopped down, the colour deepens, as in filtered white-light photos (uSun: Body.tsx).
      float stopped = 1.0 - smoothstep(0.88, 3.1, uSun);
      tint *= mix(vec3(1.0), mix(vec3(1.0, 0.66, 0.2), vec3(1.0, 0.85, 0.3), mu), stopped);
      // Hotter ground is yellower, cooler ground redder.
      tint *= vec3(1.0, 1.0 + 0.34 * heat, 1.0 + 0.6 * heat);
      gl_FragColor = vec4(photosphere * surface * limb * tint * uSun, 1.0);
      return;
    #endif

    float light;
    #if defined(ROCKY)
      float ls = 2.0 * mu0 / (mu0 + mu);
      light = mix(mu0, ls, uLunar);
    #elif defined(GIANT)
      light = pow(mu0, uMinnaert) * pow(mu, uMinnaert - 1.0);
    #else
      light = mu0;
    #endif

    float shadow = 1.0;
    #ifdef RING_SHADOW
      // Follow the ray to the Sun to the ring plane (y = 0); the ring's opacity is its shadow.
      // Derivatives are taken outside the branch, where every pixel computes them.
      float t = -vPos.y / (abs(L.y) > 1e-4 ? L.y : 1e-4);
      float r = length((vPos + t * L).xz);
      float e = fwidth(r); // edges antialiased over a pixel
      if (abs(L.y) > 1e-4 && t > 0.0) {
        float a = texture2D(uRing, vec2((r - uRingRadii.x) / (uRingRadii.y - uRingRadii.x), 0.5)).a;
        shadow *= 1.0 - 0.92 * a * smoothstep(uRingRadii.x - e, uRingRadii.x + e, r) * (1.0 - smoothstep(uRingRadii.y - e, uRingRadii.y + e, r));
      }
    #endif

    vec3 color = albedo * (light * shadow * uSun + uAmbient);

    #ifdef EARTH
      // Cloud shadows: the cloud deck sits a little above the ground, toward the Sun.
      float h = 0.006 / max(mu0g, 0.2);
      float cosLat = max(length(n.xz), 0.05);
      vec2 toSun = vec2(dot(L, T) / (6.2832 * cosLat), dot(L, B) / 3.1416) * h;
      // The same nudge the cloud deck gets, at this point's place in the deck's own frame.
      float ca = uCloudShift * 6.2832, cc = cos(ca), cs = sin(ca);
      vec2 cuv = vUv + toSun - vec2(uCloudShift, 0.0) + cloudWarp(vec3(cc * n.x - cs * n.z, n.y, cs * n.x + cc * n.z), uTime);
      float cloud = textureGrad(uClouds, vec2(fract(cuv.x), clamp(cuv.y, 0.0, 1.0)), dFdx(vUv), dFdy(vUv)).r;
      // Only thick cloud casts a shadow you'd see from orbit; thin cloud just veils.
      color *= 1.0 - 0.5 * smoothstep(0.35, 0.9, cloud) * terminator;
      // Air scatters a little blue over the whole day side, so open ocean is never black.
      color += uHaze * uSun * 0.05 * max(mu0, 0.0);

      // Sun glint on open water only.
      float water = uHasOcean > 0.5 ? texture2D(uOcean, vUv).r : 0.0;
      vec3 H = normalize(L + V);
      float nh = max(dot(n, H), 0.0);
      float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
      float glint = (pow(nh, 400.0) * 1.6 + pow(nh, 60.0) * 0.05) * (0.3 + 0.7 * fresnel);
      color += vec3(1.0, 0.96, 0.9) * water * glint * mu0 * shadow * uSun * (1.0 - 0.8 * cloud);

      // City lights where the Sun has set.
      float night = smoothstep(0.08, -0.16, mu0g);
      // Black Marble has a moonlit blue landscape under the lights; keep only the lights
      // (background red sits near 0.02 linear, towns from about 0.08), tinted like sodium lamps.
      vec3 lights = texture2D(uNight, vUv).rgb;
      lights *= smoothstep(0.035, 0.3, lights.r);
      color += lights * vec3(1.0, 0.78, 0.5) * night * 1.6;
    #endif

    // Haze toward the limb on the day side: what makes a lit globe read as having air.
    float haze = pow(1.0 - mu, 2.6) * smoothstep(-0.15, 0.35, mu0g);
    color = mix(color, uHaze * uSun, clamp(haze * length(uHaze), 0.0, 1.0) * 0.85);

    gl_FragColor = vec4(color, 1.0);
  }`;

/** Keeps uLight and uCamera in the mesh's own space. */
export function bindSpace(mesh: THREE.Object3D, material: THREE.ShaderMaterial) {
  const inv = new THREE.Matrix4();
  const sun = new THREE.Vector3();
  mesh.onBeforeRender = (_r, _s, camera) => {
    inv.copy(mesh.matrixWorld).invert();
    sun.set(0, 0, 0).applyMatrix4(inv).normalize();
    material.uniforms.uLight.value.copy(sun);
    material.uniforms.uCamera.value.copy(camera.position).applyMatrix4(inv);
  };
}

export function planetMaterial(o: PlanetOptions) {
  const defines: Record<string, string> = {};
  if (o.shading === "rocky") defines.ROCKY = "";
  if (o.shading === "giant") defines.GIANT = "";
  if (o.flow) defines.FLOW = "";
  if (o.shading === "earth") defines.EARTH = "";
  if (o.shading === "sun") defines.SUN = "";
  if (o.ring) defines.RING_SHADOW = "";
  return new THREE.ShaderMaterial({
    defines,
    uniforms: {
      uLight: { value: new THREE.Vector3(1, 0, 0) },
      uCamera: { value: new THREE.Vector3(0, 0, 5) },
      uMap: { value: o.map },
      uNormal: { value: null },
      uNormalScale: { value: 1 },
      uNight: { value: null },
      uClouds: { value: null },
      uOcean: { value: null },
      uHasOcean: { value: 0 },
      uCloudShift: { value: 0 },
      uTime: motionTime,
      uCellPhase: motionPhase,
      uRing: { value: o.ring?.map ?? null },
      uRingRadii: { value: new THREE.Vector2(o.ring?.inner ?? 0, o.ring?.outer ?? 1) },
      uAmbient: { value: o.shading === "sun" ? 0 : AMBIENT },
      uSun: { value: o.shading === "sun" ? 3.1 : SUN }, // the Sun is HDR so only it blooms (Body.tsx sets it)
      uMinnaert: { value: o.minnaert ?? 1 },
      uLunar: { value: o.lunar ?? 0 },
      uHaze: { value: new THREE.Vector3(...(o.haze ?? [0, 0, 0])) },
      uOblate: { value: 1 / (1 - (o.flat ?? 0)) ** 2 },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
}

/** Turns relief on once a normal map is loaded (recompiles once). */
export function setNormalMap(m: THREE.ShaderMaterial, tex: THREE.Texture | null, scale = 1) {
  const had = "HAS_NORMAL" in m.defines;
  if (tex) m.defines.HAS_NORMAL = ""; else delete m.defines.HAS_NORMAL;
  if (had !== !!tex) m.needsUpdate = true;
  m.uniforms.uNormal.value = tex;
  m.uniforms.uNormalScale.value = scale;
}

/** Earth's cloud deck: lit by the Sun, dark at night (so it hides the city lights under it). */
export function cloudMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(1, 0, 0) }, uCamera: { value: new THREE.Vector3() }, uMap: { value: map }, uTime: motionTime },
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      ${common}
      ${noise}
      uniform sampler2D uMap;
      uniform float uTime;
      void main() {
        vec3 n = normalize(vPos);
        float mu0 = dot(n, uLight);
        vec2 uv = vUv + cloudWarp(n, uTime);
        float c = textureGrad(uMap, vec2(fract(uv.x), clamp(uv.y, 0.0, 1.0)), dFdx(vUv), dFdy(vUv)).r;
        float lit = max(mu0, 0.0) * ${SUN.toFixed(2)} + 0.01;
        // Thin cloud fades out toward the limb less than thick cloud.
        gl_FragColor = vec4(vec3(0.96, 0.97, 1.0) * lit, smoothstep(0.03, 0.85, c));
      }`,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Saturn's rings, built in the ring plane (y = 0, body space). Lit side: Lommel–Seeliger, as
 * for any dusty surface. Unlit side: only light that gets through. Saturn's shadow is exact.
 */
export function ringMaterial(map: THREE.Texture, planetRadius: number, flat = 0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(1, 0, 0) },
      uCamera: { value: new THREE.Vector3() },
      uMap: { value: map },
      uR: { value: planetRadius },
      uStretch: { value: 1 / (1 - flat) },
    },
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D uMap;
      uniform float uR;
      uniform float uStretch; // 1 / (1 - flattening)
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        vec3 V = normalize(uCamera - vPos);
        float mu0 = abs(uLight.y), mu = max(abs(V.y), 1e-3);
        // Exactly edge-on counts as the lit side, so the choice can't flip from pixel to pixel.
        bool litSide = uLight.y * V.y >= 0.0;
        // Light that gets through can't come out brighter than it falls on the ring: capped where
        // the view is flatter than the light, or grazing views just under the plane blow out to white.
        float light = litSide ? 2.0 * mu0 / (mu0 + mu) : 1.6 * tex.a * (1.0 - tex.a) * min(1.0, mu0 / mu);
        // Saturn's shadow: does the ray to the Sun hit the globe? Stretched along the pole, the
        // flattened globe is a sphere of radius uR (the ring plane, y = 0, doesn't move).
        vec3 s = vec3(1.0, uStretch, 1.0), P = vPos * s, L = uLight * s;
        float b = dot(P, L);
        float c = dot(P, P) - uR * uR;
        // Antialiased over about a pixel: the edge is a curve across the ring plane.
        float D = b * b - dot(L, L) * c, w = fwidth(D);
        float shadow = b < 0.0 ? 1.0 - smoothstep(-w, w, D) : 1.0;
        // The ring map's colors run dark next to the globe's; ring particles are bright ice.
        gl_FragColor = vec4(tex.rgb * 2.4 * (light * shadow * ${SUN.toFixed(2)} + 0.01), tex.a);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** Thin shell outside the planet: blue at the limb, a narrow warm band at the terminator, nothing at night. */
export function atmosphereMaterial(color: [number, number, number], strength: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(1, 0, 0) },
      uCamera: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color(...color) },
      uStrength: { value: strength },
    },
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      ${common}
      uniform vec3 uColor;
      uniform float uStrength;
      void main() {
        vec3 n = normalize(vPos);
        vec3 V = normalize(uCamera - vPos);
        // Peaks just inside the shell's edge and fades to nothing at it: a glow, not an outline.
        float x = max(dot(n, V), 0.0);
        float rim = pow(1.0 - x, 4.0) * smoothstep(0.0, 0.22, x);
        float day = dot(n, uLight);
        float lit = smoothstep(-0.18, 0.2, day);
        float dusk = smoothstep(-0.15, 0.0, day) * (1.0 - smoothstep(0.0, 0.18, day));
        // A short step from blue to orange, so the band doesn't pass through mauve on the way.
        vec3 c = mix(uColor, vec3(1.0, 0.5, 0.28), smoothstep(0.25, 0.75, dusk) * 0.55);
        // Backlit: with the Sun behind the planet, the air scatters light forward into a thin
        // ring, reddened by the long path through it and brightest on the side the light comes
        // from. Exactly behind, the ring is even all the way round.
        float behind = pow(max(-dot(V, uLight), 0.0), 6.0);
        vec3 nt = n - V * dot(n, V), lt = uLight - V * dot(uLight, V);
        float ll = length(lt);
        float toward = max(dot(nt / max(length(nt), 1e-4), lt / max(ll, 1e-4)), 0.0);
        float side = mix(1.0, 0.15 + 0.85 * toward * toward, smoothstep(0.0, 0.3, ll));
        float thin = pow(1.0 - x, 8.0) * smoothstep(0.0, 0.12, x);
        vec3 red = mix(vec3(1.0, 0.45, 0.2), uColor, 0.1);
        gl_FragColor = vec4((c * rim * lit + red * thin * behind * side * 1.6) * uStrength, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * The corona: a camera-facing quad through the Sun's centre. A few broad streamers reach out
 * along the Sun's equator and short faint plumes rise at the poles, as in eclipse photos; they
 * turn slowly. uLimb is where the visible edge falls in the quad's plane (past 1 when close);
 * uPole is the Sun's pole in the quad's plane (short when it points at the camera); uFall sets
 * how fast the glow fades, steeper close up so the sky behind the UI stays dark. size = the quad's
 * half-width in Sun radii. The disk in front hides the middle of the quad.
 */
export function coronaMaterial(size: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: motionTime,
      uSize: { value: size },
      uFall: { value: 3.4 },
      uLimb: { value: 1 },
      uGain: { value: 1 },
      uPole: { value: new THREE.Vector2(0, 1) },
    },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${noise}
      uniform float uTime;
      uniform float uSize;
      uniform float uFall;
      uniform float uLimb;
      uniform float uGain;
      uniform vec2 uPole;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c) * uSize; // in Sun radii
        vec2 dir = c / max(length(c), 1e-4);
        float pl = length(uPole);
        float eq = 1.0 - abs(dot(dir, pl > 1e-3 ? uPole / pl : vec2(0.0, 1.0)));
        eq = mix(1.0, eq * eq, min(pl, 1.0)); // with the pole toward the camera, every direction is equatorial
        float streamer = 0.5 + 0.5 * gnoise(vec3(dir * 2.2, uTime * 0.03)); // a few broad ones
        float plume = 0.6 + 0.4 * gnoise(vec3(dir * 14.0, uTime * 0.02));
        float reach = eq * streamer * streamer; // streamers and plumes carry the shape, not an even band
        float s = r - uLimb;
        float glow = exp(-s * uFall * mix(1.8, 0.55, reach)) * smoothstep(-0.01, 0.05, s);
        float b = glow * (0.1 + 0.9 * reach + 0.3 * (1.0 - eq) * plume);
        // Warm against the limb, so it carries the disk's edge on with no seam and no paler ring;
        // pearl further out, as in eclipse photos. The bloom adds the soft glow.
        vec3 tone = mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.9, 0.8), smoothstep(0.0, 0.6, s));
        vec3 col = tone * b * 0.8 * uGain;
        gl_FragColor = vec4(col * (1.0 - smoothstep(uSize * 0.8, uSize, r)), 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

/** How far the corona's glow reaches, in multiples of the visible disk's radius, for the label backing. */
export function coronaReach(fall: number, limb: number, gain: number, far: number) {
  // A typical streamer (falloff about 0.9 x uFall, peak about 0.8 x gain) down to 0.04, about where
  // 11 px text in --ink-soft still clears 4.5:1, plus a quarter radius for the bloom around the disk. Close up
  // (far 0: stopped down, little bloom) it ends nearer: the text clears from about 1.3 radii out, measured.
  const level = THREE.MathUtils.lerp(0.15, 0.04, far), bloom = THREE.MathUtils.lerp(0.06, 0.25, far);
  return (limb + bloom + Math.max(Math.log((0.8 * gain) / level), 0) / (fall * 0.9)) / limb;
}
