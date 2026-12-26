import { useEffect, useMemo } from "react";
import { fileGot, fileIn, inbound } from "../state/arrival";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OBLIQUITY } from "./looks";
import { initTextures, isMissing, loadMap, pickTier, releaseMap } from "./textures";

// Galactic-coordinate star map (south at the top, longitude increasing leftward),
// rotated into the ecliptic frame with the J2000 galactic matrix.
const R = [ // equatorial -> galactic
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];
function localToScene(lx: number, ly: number, lz: number) {
  const g = [lx, lz, -ly];
  const eq = [0, 1, 2].map((i) => R[0][i] * g[0] + R[1][i] * g[1] + R[2][i] * g[2]);
  const c = Math.cos(OBLIQUITY), s = Math.sin(OBLIQUITY);
  return [eq[0], -s * eq[1] + c * eq[2], -(c * eq[1] + s * eq[2])];
}

/** settled: the star map is in, or won't be. The way in waits for it: it opens on the stars. */
export const sky = { settled: false };

const DEEP_SKY = 3;

export function Sky() {
  const mesh = useMemo(() => {
    const X = localToScene(1, 0, 0), Y = localToScene(0, 1, 0), Z = localToScene(0, 0, 1);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
    m.visible = false; // until the map arrives, so the sky never shows as a gray sphere
    m.matrixAutoUpdate = false;
    m.matrix.set(X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, 0, 0, 0, 1)
      .multiply(new THREE.Matrix4().makeScale(1500, 1500, 1500));
    m.renderOrder = -1;
    m.frustumCulled = false;
    return m;
  }, []);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    let live = true;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    initTextures(gl)
      .then(() => loadMap("Sky/stars", pickTier("Sky/stars", 4096), (bytes) => fileGot("Sky/stars", bytes)))
      .then((map) => {
        if (!live) { releaseMap(map); return; }
        sky.settled = true;
        fileIn("Sky/stars");
        if (isMissing(map)) return; // no stars beats a gray sphere
        mat.map = map;
        mat.needsUpdate = true;
        mesh.visible = true;
      });
    // Frees the map and the GPU side. Under StrictMode the mesh is mounted again in development:
    // three uploads the sphere again, and the map is loaded again.
    return () => {
      live = false;
      if (mat.map) {
        releaseMap(mat.map);
        mat.map = null;
        mat.needsUpdate = true;
        mesh.visible = false;
      }
      mesh.geometry.dispose();
      mat.dispose();
    };
  }, [gl, mesh]);
  // Centered on the camera: stars sit at infinity.
  useFrame(({ camera }) => {
    // Out among the stars, before the Sun is close, the exposure is longer: the Milky Way shows. It settles on the way in.
    (mesh.material as THREE.MeshBasicMaterial).color.setScalar(THREE.MathUtils.lerp(DEEP_SKY, 0.85, THREE.MathUtils.smootherstep(inbound.k, 0.15, 0.85)));
    mesh.matrix.setPosition(camera.position);
    mesh.matrixWorldNeedsUpdate = true;
  });
  return <primitive object={mesh} />;
}
