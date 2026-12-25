import * as THREE from "three";

const eye = new THREE.Vector3(), across = new THREE.Vector3();
/** The angle one pixel takes up. */
export const pixel = (camera: THREE.PerspectiveCamera, height: number) => (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / height;
/** Writes one tick, as point n and n + 1 of arr: length pixels long from anywhere, square to its line as it's seen. */
export function writeTick(arr: Float32Array, n: number, p: THREE.Vector3, along: THREE.Vector3, camera: THREE.PerspectiveCamera, px: number, length: number) {
  eye.copy(p).sub(camera.position);
  across.copy(along).cross(eye).setLength((length / 2) * px * eye.length());
  for (let k = 0; k < 3; k++) {
    arr[n * 3 + k] = p.getComponent(k) + across.getComponent(k);
    arr[n * 3 + 3 + k] = p.getComponent(k) - across.getComponent(k);
  }
}
