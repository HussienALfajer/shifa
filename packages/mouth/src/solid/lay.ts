// Where the mouth lies on the sheet: two arches open like a book, side by side on a wide sheet, one
// above the other on a phone.
import * as THREE from 'three';
import type { Jaw } from './jaw.ts';
import { V } from './maths.ts';

/** A long lens, so that the open arches keep their measure. */
export const LENS = 14;
/** From this width on the arches lie side by side; the names on the sheet turn there too (css). */
export const BESIDE = 640;
export interface Sheet {
  readonly w: number;
  readonly h: number;
}

/** Lays both jaws and says how many millimetres the sheet is high. `size`: a child's jaw is less. */
export function lay(jaws: readonly Jaw[], { w, h }: Sheet, size: number): number {
  const beside = w > BESIDE;
  const mm = beside
    ? Math.max((size * 78) / h, (size * 150 + 16) / w)
    : Math.max((size * 128 + 15) / h, (size * 74 + 16) / w);
  const middle = V(0, 0, -26.5 * size);
  for (const { upper, group } of jaws) {
    group.rotation.set(upper ? -Math.PI / 2 : Math.PI / 2, 0, 0);
    const way = upper ? 1 : -1;
    const at = beside
      ? V((way * w * mm) / 4, upper ? -1 : 0, 0)
      : V(0, (way * h * mm) / 4 + (upper ? -1 : 3), 0);
    group.position.copy(at.sub(middle.clone().applyEuler(group.rotation)));
    group.updateMatrixWorld(true);
  }
  return mm * h;
}

/** Puts the eye so that `high` millimetres fill the sheet. */
export function face(eye: THREE.PerspectiveCamera, { w, h }: Sheet, high: number) {
  eye.aspect = w / h;
  eye.position.set(0, 0, high / 2 / Math.tan(THREE.MathUtils.degToRad(LENS / 2)));
  eye.lookAt(0, 0, 0);
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
}
