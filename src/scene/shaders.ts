// Planet materials (docs/plans/planet-detail.md §4). All lighting runs in the body's own
// space, with the Sun far enough away that its rays are parallel across the body.
// Output is linear HDR; OutputPass applies ACES and sRGB.
import * as THREE from "three";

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
}

const SUN = 1.02; // irradiance at the body; matches the previous point light (3.2 / π)
const AMBIENT = 0.006;

const common = /* glsl */ `
  uniform vec3 uLight;   // unit vector to the Sun, body space
  uniform vec3 uCamera;  // camera position, body space
  varying vec3 vPos;
  varying vec2 vUv;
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
  #endif
  #ifdef RING_SHADOW
    uniform sampler2D uRing;
    uniform vec2 uRingRadii;
  #endif
  uniform float uMinnaert;
  uniform float uLunar;
  uniform vec3 uHaze;

  void main() {
    vec3 n = normalize(vPos);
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

    vec3 albedo = texture2D(uMap, vUv).rgb;

    #if defined(SUN)
      // Limb darkening (Eddington) and a warmer limb.
      float limb = 0.4 + 0.6 * mu;
      vec3 tint = mix(vec3(1.0, 0.62, 0.38), vec3(1.0), pow(mu, 0.35));
      gl_FragColor = vec4(albedo * limb * tint * uSun, 1.0);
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
      float cloud = texture2D(uClouds, vUv + toSun).r;
      color *= 1.0 - 0.5 * cloud * terminator;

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
      uRing: { value: o.ring?.map ?? null },
      uRingRadii: { value: new THREE.Vector2(o.ring?.inner ?? 0, o.ring?.outer ?? 1) },
      uAmbient: { value: o.shading === "sun" ? 0 : AMBIENT },
      uSun: { value: o.shading === "sun" ? 2.4 : SUN }, // the Sun is HDR so only it blooms
      uMinnaert: { value: o.minnaert ?? 1 },
      uLunar: { value: o.lunar ?? 0 },
      uHaze: { value: new THREE.Vector3(...(o.haze ?? [0, 0, 0])) },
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
    uniforms: { uLight: { value: new THREE.Vector3(1, 0, 0) }, uCamera: { value: new THREE.Vector3() }, uMap: { value: map } },
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D uMap;
      void main() {
        vec3 n = normalize(vPos);
        float mu0 = dot(n, uLight);
        float c = texture2D(uMap, vUv).r;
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
export function ringMaterial(map: THREE.Texture, planetRadius: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(1, 0, 0) },
      uCamera: { value: new THREE.Vector3() },
      uMap: { value: map },
      uR: { value: planetRadius },
    },
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D uMap;
      uniform float uR;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        vec3 V = normalize(uCamera - vPos);
        float mu0 = abs(uLight.y), mu = max(abs(V.y), 1e-3);
        bool litSide = sign(uLight.y) == sign(V.y);
        float light = litSide ? 2.0 * mu0 / (mu0 + mu) : 1.6 * tex.a * (1.0 - tex.a) * mu0 / mu;
        // Saturn's shadow: does the ray to the Sun hit the globe?
        float b = dot(vPos, uLight);
        float c = dot(vPos, vPos) - uR * uR;
        // Antialiased over about a pixel: the edge is a curve across the ring plane.
        float D = b * b - c, w = fwidth(D);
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
        vec3 c = mix(uColor, vec3(1.0, 0.5, 0.28), dusk * 0.55);
        gl_FragColor = vec4(c * rim * lit * uStrength, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}
