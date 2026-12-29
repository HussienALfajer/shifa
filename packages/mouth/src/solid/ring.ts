// The line around a chosen tooth: the crown a little larger, seen only past its own edge.
import * as THREE from 'three';
import type { Place } from './jaw.ts';
import { PAINT } from './looks.ts';

/** One for each mouth, which ends it: a shared one would keep every closed mouth in memory. */
export const ringLine = () =>
  new THREE.MeshBasicMaterial({
    color: PAINT.ring,
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: THREE.NotEqualStencilFunc,
  });
const WIDE = 0.6;

/** Puts it on; what is given back takes it off. */
export function ringAround({ crown, coat }: Place, line: THREE.Material): () => void {
  const shape = crown.geometry.clone();
  const [p, q] = [shape.getAttribute('position'), shape.getAttribute('normal')];
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(
      i,
      p.getX(i) + q.getX(i) * WIDE,
      p.getY(i) + q.getY(i) * WIDE,
      p.getZ(i) + q.getZ(i) * WIDE,
    );
  }
  const ring = new THREE.Mesh(shape, line);
  ring.renderOrder = 5;
  ring.name = 'ring';
  crown.add(ring);
  Object.assign(coat.material, {
    stencilWrite: true,
    stencilRef: 1,
    stencilZPass: THREE.ReplaceStencilOp,
  });
  return () => {
    ring.removeFromParent();
    shape.dispose();
    coat.material.stencilWrite = false;
  };
}
