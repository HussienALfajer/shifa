// What is done to one tooth while its inside is explained.
import { shapeOf } from '@shifa/tooth-art';
import * as THREE from 'three';
import { NO_MARKS } from '../../marks.ts';
import type { ToldCoats } from './coats.ts';
import type { ToldMouth } from './mouth.ts';
import { insideOf } from './root.ts';

const LEAN = THREE.MathUtils.degToRad(24);

/** Takes off again what was added. */
export type Undo = () => void;

/** Through a gap with the gum clear, the teeth of the other side would stand in the empty place. */
export function clearBehind(m: ToldMouth, n: number): Undo {
  const side = m.places.get(n)?.seat.s ?? 0;
  const across = (s: number) => s * side < 0;
  const hidden: THREE.Object3D[] = [];
  for (const [other, { jaw, seat, crown }] of m.places) {
    if (!across(seat.s) || other % 10 < 3) continue;
    const root = jaw.roots.get(other);
    hidden.push(crown, ...(root ? [root] : []));
  }
  hidden.push(...m.jaws.flatMap((j) => j.links).filter((l) => across(l.position.x)));
  const seen = hidden.filter((o) => o.visible);
  for (const o of seen) o.visible = false;
  return () => {
    for (const o of seen) o.visible = true;
  };
}

/** An impacted tooth lies in the bone and leans; without this it would stand among the others. */
export function sink(m: ToldMouth, n: number): Undo | null {
  const place = m.places.get(n);
  if (!place || (m.marks[n] ?? NO_MARKS).gone !== null) return null;
  const { crown, seat, jaw } = place;
  // The x of a seat goes to the front of the mouth on both sides.
  const under = seat.basis
    .clone()
    .multiply(new THREE.Matrix4().makeTranslation(-1.5, 0, -seat.height * 1.15))
    .multiply(new THREE.Matrix4().makeRotationY(LEAN));
  const parts = [crown, jaw.roots.get(n)].filter((o) => o !== undefined);
  const put = (at: THREE.Matrix4) => {
    for (const o of parts) {
      o.matrix.copy(at);
      o.matrixWorldNeedsUpdate = true;
    }
  };
  put(under);
  return () => {
    put(seat.basis);
  };
}

/** The tooth made clear, with its nerve inside, or the filling that took its place. A crown that was
 * just put on (`kept`) stays solid: it is what the patient gets. */
export function openTooth(m: ToldMouth, n: number, kept: boolean, coats: ToldCoats): Undo | null {
  const place = m.places.get(n);
  const marks = m.marks[n] ?? NO_MARKS;
  const root = place?.jaw.roots.get(n);
  // Neither an implant nor a gap has one, with a bridge over it or without.
  if (!place || !root || marks.implant || marks.gone !== null) return null;
  const { crown, coat, seat, jaw } = place;
  const pulp = insideOf(shapeOf(n), seat.basis, marks.canal ? coats.packed : coats.nerve);
  jaw.group.add(pulp);
  root.material = coats.rootGlass;
  const glass = { transparent: true, opacity: 0.5, depthWrite: false, needsUpdate: true };
  if (!kept) Object.assign(coat.material, glass);
  const thin = kept ? [root] : [root, crown];
  for (const x of thin) {
    x.castShadow = false;
    x.renderOrder = 3;
  }
  return () => {
    pulp.removeFromParent();
    for (const o of pulp.children)
      if (o instanceof THREE.Mesh) (o as THREE.Mesh).geometry.dispose();
    root.material = coats.root;
    const solid = { transparent: false, opacity: 1, depthWrite: true, needsUpdate: true };
    Object.assign(coat.material, solid);
    for (const x of thin) {
      x.castShadow = true;
      x.renderOrder = 0;
    }
  };
}
