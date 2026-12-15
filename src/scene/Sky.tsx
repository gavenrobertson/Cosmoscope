import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { OBLIQUITY, texture } from "./looks";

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

export function Sky() {
  const mesh = useMemo(() => {
    const X = localToScene(1, 0, 0), Y = localToScene(0, 1, 0), Z = localToScene(0, 0, 1);
    const mat = new THREE.MeshBasicMaterial({ map: texture("4k_stars_milky_way.jpg"), side: THREE.DoubleSide, depthWrite: false });
    mat.color.setScalar(0.85);
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
    m.matrixAutoUpdate = false;
    m.matrix.set(X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, 0, 0, 0, 1)
      .multiply(new THREE.Matrix4().makeScale(1500, 1500, 1500));
    m.renderOrder = -1;
    m.frustumCulled = false;
    return m;
  }, []);
  // Centered on the camera: stars sit at infinity.
  useFrame(({ camera }) => {
    mesh.matrix.setPosition(camera.position);
    mesh.matrixWorldNeedsUpdate = true;
  });
  return <primitive object={mesh} />;
}
