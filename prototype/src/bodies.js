// Realistic planet rendering: textured spheres, real axial tilts, Earth's day/night
// terminator from sidereal time, city lights, clouds, atmosphere rims, Saturn's rings,
// and a galactic star map rotated into the ecliptic frame.
//
// Prototype textures: Solar System Scope (CC BY 4.0, from NASA data). Production
// should use NASA originals (Blue Marble, Viking MDIM, Cassini maps) as KTX2.
import * as THREE from "three";
import * as A from "astronomy-engine";

const loader = new THREE.TextureLoader();
const texCache = {};
function tex(name, color = true) {
  if (texCache[name]) return texCache[name];
  const t = loader.load(`/textures/${name}`);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return (texCache[name] = t);
}

const DEG = Math.PI / 180;
const OBLIQUITY = 23.4393 * DEG;

// pole = IAU north pole, J2000 [RA, Dec] in degrees (Archinal et al. 2018), so each
// planet's axis points where it really does. rot = sidereal period in hours.
export const LOOK = {
  Sun:     { map: "2k_sun.jpg", pole: [286.13, 63.87], rot: 609.1 },
  Mercury: { map: "2k_mercury.jpg", pole: [281.01, 61.42], rot: 1407.6 },
  Venus:   { map: "2k_venus_atmosphere.jpg", pole: [272.76, 67.16], rot: -5832.5, atmo: [1.0, 0.86, 0.6], atmoPower: 2.2, atmoStrength: 0.7 },
  Earth:   { map: "2k_earth_daymap.jpg", night: "2k_earth_nightmap.jpg", clouds: "2k_earth_clouds.jpg", pole: [0, 90], rot: 23.934, atmo: [0.35, 0.6, 1.0], atmoPower: 3.0, atmoStrength: 1.3 },
  Mars:    { map: "2k_mars.jpg", pole: [317.68, 52.89], rot: 24.623, atmo: [1.0, 0.62, 0.42], atmoPower: 4.0, atmoStrength: 0.45 },
  Jupiter: { map: "2k_jupiter.jpg", pole: [268.06, 64.50], rot: 9.925 },
  Saturn:  { map: "2k_saturn.jpg", pole: [40.59, 83.54], rot: 10.656, ring: "2k_saturn_ring_alpha.png" },
  Uranus:  { map: "2k_uranus.jpg", pole: [257.31, -15.18], rot: -17.24, atmo: [0.6, 0.9, 1.0], atmoPower: 3.0, atmoStrength: 0.5 },
  Neptune: { map: "2k_neptune.jpg", pole: [299.36, 43.46], rot: 16.11, atmo: [0.4, 0.6, 1.0], atmoPower: 3.0, atmoStrength: 0.6 },
};

// Fresnel rim, lit only on the day side (the Sun sits at the scene origin).
function atmosphereMaterial(color, power, strength) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(...color) }, uPower: { value: power }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vWN; varying vec3 vWP;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vWN = normalize(mat3(modelMatrix) * normal);
        vWP = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uPower; uniform float uStrength;
      varying vec3 vN; varying vec3 vV; varying vec3 vWN; varying vec3 vWP;
      void main() {
        float rim = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), uPower);
        float day = smoothstep(-0.35, 0.45, dot(normalize(vWN), normalize(-vWP)));
        gl_FragColor = vec4(uColor * rim * day * uStrength, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

// Earth: city lights only where the Sun has set.
function earthMaterial(look) {
  const m = new THREE.MeshStandardMaterial({
    map: tex(look.map), roughness: 0.9, metalness: 0,
    emissiveMap: tex(look.night), emissive: new THREE.Color(1, 0.85, 0.6), emissiveIntensity: 1.6,
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec3 vWN2; varying vec3 vWP2;\n" + sh.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\n vWN2 = normalize(mat3(modelMatrix) * objectNormal);\n vWP2 = (modelMatrix * vec4(transformed, 1.0)).xyz;"
    );
    sh.fragmentShader = "varying vec3 vWN2; varying vec3 vWP2;\n" + sh.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(0.12, -0.18, dot(normalize(vWN2), normalize(-vWP2)));"
    );
  };
  return m;
}

// RingGeometry's default UVs are planar; the ring texture runs radially.
function ringGeometry(inner, outer) {
  const g = new THREE.RingGeometry(inner, outer, 160, 1);
  const pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
  }
  return g;
}

// Equatorial J2000 unit vector -> scene (ecliptic, y up).
function eqToScene([x, y, z]) {
  const c = Math.cos(OBLIQUITY), s = Math.sin(OBLIQUITY);
  const ex = x, ey = c * y + s * z, ez = -s * y + c * z;
  return new THREE.Vector3(ex, ez, -ey);
}
function poleToScene([ra, dec]) {
  const a = ra * DEG, d = dec * DEG;
  return eqToScene([Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]);
}

export function createBody(b, segments = 64) {
  const look = LOOK[b.id];
  const group = new THREE.Group();   // positioned on the orbit
  const tilt = new THREE.Group();    // axial tilt (about the vernal-equinox axis)
  tilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), poleToScene(look.pole));
  group.add(tilt);
  const spin = new THREE.Group();    // rotation about the pole
  tilt.add(spin);

  const geo = new THREE.SphereGeometry(b.radius, segments, segments / 2);
  let real;
  if (b.id === "Sun") {
    real = new THREE.MeshBasicMaterial({ map: tex(look.map) });
    real.color.setScalar(2.4); // HDR, so bloom picks the Sun up and nothing else
  } else if (b.id === "Earth") {
    real = earthMaterial(look);
  } else {
    real = new THREE.MeshStandardMaterial({ map: tex(look.map), roughness: 1, metalness: 0 });
  }
  const flat = new THREE.MeshBasicMaterial();
  const mesh = new THREE.Mesh(geo, real);
  spin.add(mesh);

  const extras = [];
  if (look.clouds) {
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(b.radius * 1.012, segments, segments / 2),
      new THREE.MeshStandardMaterial({ alphaMap: tex(look.clouds, false), transparent: true, depthWrite: false, roughness: 1 })
    );
    spin.add(clouds);
    extras.push(clouds);
  }
  if (look.atmo) {
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(b.radius * 1.035, segments, segments / 2),
      atmosphereMaterial(look.atmo, look.atmoPower, look.atmoStrength)
    );
    tilt.add(atmo);
    extras.push(atmo);
  }
  let ring = null;
  if (look.ring) {
    ring = new THREE.Mesh(
      ringGeometry(b.radius * 1.24, b.radius * 2.27),
      new THREE.MeshBasicMaterial({ map: tex(look.ring), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(0.95, 0.9, 0.82) })
    );
    ring.rotation.x = -Math.PI / 2;
    tilt.add(ring);
  }

  return {
    group, mesh, spin, ring, extras, real, flat,
    // Earth: GMST puts the real hemisphere in daylight. Others: true rate, arbitrary phase.
    setTime(date) {
      if (b.id === "Earth") {
        spin.rotation.y = A.SiderealTime(date) * 15 * DEG;
        if (extras[0]) extras[0].rotation.y = (date.getTime() / 3.6e6) * 0.004; // clouds drift
      } else {
        spin.rotation.y = ((date.getTime() / 3.6e6) / look.rot) * Math.PI * 2;
      }
    },
    setFlat(on, color) {
      mesh.material = on ? flat : real;
      if (on) flat.color.copy(color);
      for (const e of extras) e.visible = !on;
      if (ring) {
        ring.material.map = on ? null : tex(look.ring);
        ring.material.alphaMap = on ? tex(look.ring, false) : null;
        ring.material.color.copy(on ? color : new THREE.Color(0.95, 0.9, 0.82));
        ring.material.needsUpdate = true;
      }
    },
  };
}

// Galactic-coordinate star map (south at top, longitude increasing leftward),
// rotated into the scene's ecliptic frame with the J2000 galactic matrix.
export function createSky() {
  const R = [ // equatorial -> galactic
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [0.4941094279, -0.44482963, 0.7469822445],
    [-0.867666149, -0.1980763734, 0.4559837762],
  ];
  const col = (lx, ly, lz) => {
    const g = [lx, lz, -ly];                                  // sphere local -> galactic
    const eq = [0, 1, 2].map((i) => R[0][i] * g[0] + R[1][i] * g[1] + R[2][i] * g[2]); // R^T
    const c = Math.cos(OBLIQUITY), s = Math.sin(OBLIQUITY);
    const ecl = [eq[0], c * eq[1] + s * eq[2], -s * eq[1] + c * eq[2]];
    return [ecl[0], ecl[2], -ecl[1]];                         // ecliptic -> scene
  };
  const X = col(1, 0, 0), Y = col(0, 1, 0), Z = col(0, 0, 1);
  const m = new THREE.Matrix4().set(
    X[0], Y[0], Z[0], 0,
    X[1], Y[1], Z[1], 0,
    X[2], Y[2], Z[2], 0,
    0, 0, 0, 1
  ).multiply(new THREE.Matrix4().makeScale(1500, 1500, 1500));
  const mat = new THREE.MeshBasicMaterial({ map: tex("4k_stars_milky_way.jpg"), side: THREE.DoubleSide, depthWrite: false });
  mat.color.setScalar(0.85);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
  sky.matrixAutoUpdate = false;
  sky.matrix.copy(m);
  sky.renderOrder = -1;
  return sky;
}
