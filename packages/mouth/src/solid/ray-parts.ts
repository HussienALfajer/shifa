// The gum is one shape of sixty thousand triangles, and a ray would try each of them on every press.
// Its triangles lie in order along the arch, so they are boxed in parts and only a part that the ray
// passes through is tried.
import * as THREE from 'three';

/** Corners of one part: whole triangles. */
const PART = 6 * 640;

export function pressInParts(mesh: THREE.Mesh): void {
  const { geometry } = mesh;
  const { index } = geometry;
  const at = geometry.getAttribute('position');
  if (!index) throw new Error('parts are made of corners in order');
  const boxes: THREE.Box3[] = [];
  const p = new THREE.Vector3();
  for (let from = 0; from < index.count; from += PART) {
    const box = new THREE.Box3();
    for (let i = from; i < Math.min(from + PART, index.count); i++)
      box.expandByPoint(p.fromBufferAttribute(at, index.getX(i)));
    boxes.push(box);
  }
  const whole = mesh.raycast.bind(mesh);
  const back = new THREE.Matrix4();
  const local = new THREE.Ray();
  mesh.raycast = (ray, found) => {
    local.copy(ray.ray).applyMatrix4(back.copy(mesh.matrixWorld).invert());
    boxes.forEach((box, i) => {
      if (!local.intersectsBox(box)) return;
      geometry.setDrawRange(i * PART, PART);
      whole(ray, found);
    });
    geometry.setDrawRange(0, Number.POSITIVE_INFINITY);
  };
}
