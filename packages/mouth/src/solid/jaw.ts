// One jaw: its teeth on the arch, the gum around them, and what lies inside. The teeth are built
// once; the gum again whenever a tooth goes, an implant comes or a bridge spans a gap. What takes
// long yields between its parts, so that the page stays alive while a mouth is built.
import { archOf, isUpper, type Teeth } from '@shifa/dental-chart';
import * as THREE from 'three';
import type { Marks, MouthMarks } from '../marks.ts';
import { NO_MARKS } from '../marks.ts';
import { archWay, jawScale, seatTeeth, type Way } from './arch.ts';
import { type Coats, type ToothCoat, toothCoat } from './coats.ts';
import { crownOf } from './crown.ts';
import { buildRidge } from './gum.ts';
import { implantOf } from './implant.ts';
import { pressInParts } from './ray-parts.ts';
import { buildRoof, buildTongue } from './roof.ts';
import type { Form, Seat } from './types.ts';

export type Steps<T> = Generator<undefined, T, undefined>;
export interface Place {
  readonly seat: Seat;
  readonly crown: THREE.Mesh;
  readonly coat: ToothCoat;
}
export interface Jaw {
  readonly upper: boolean;
  readonly group: THREE.Group;
  readonly places: ReadonlyMap<number, Place>;
  readonly way: (s: number) => Way;
  /** The gum and what changes with it: palate, implants, what joins a bridge. */
  readonly soft: THREE.Group;
}

/** An implant without a crown stands alone in the gum. */
export const formOf = (m: Marks): Form => ({
  gone: m.gone !== null || (m.implant && !m.crown && !m.crownPlan),
  implant: m.implant ? 'existing' : m.implantPlan ? 'planned' : null,
  pontic: m.pontic,
  bridge: m.bridge,
});
/** A unit of a bridge has its crown, over a gap too. */
const stands = (f: Form) => !f.gone || f.bridge !== null;
/** The teeth whose places changed their shape, so that the gum does not fit any more. */
export const sameForms = (a: MouthMarks, b: MouthMarks, list: Iterable<number>) =>
  [...list].every(
    (n) => JSON.stringify(formOf(a[n] ?? NO_MARKS)) === JSON.stringify(formOf(b[n] ?? NO_MARKS)),
  );

export function* raiseTeeth(
  teeth: Teeth,
  upper: boolean,
  soft: THREE.Material,
  told = false,
): Steps<Jaw> {
  const list = archOf(teeth, upper);
  for (const n of list) {
    crownOf(n);
    yield;
  }
  const scale = jawScale(teeth.dentition);
  const way = archWay(upper, scale);
  return raiseSeats(seatTeeth(list, way), { upper, scale, way, soft, told });
}
/** The teeth on these seats, and the tongue. */
export function raiseSeats(
  seats: readonly Seat[],
  {
    upper,
    scale,
    way,
    soft,
    told = false,
  }: Pick<Jaw, 'upper' | 'way'> & { scale: number; soft: THREE.Material; told?: boolean },
): Jaw {
  const group = new THREE.Group();
  const places = new Map(
    seats.map((seat): [number, Place] => {
      const coat = toothCoat(seat.height, seat.kind, told);
      const crown = new THREE.Mesh(crownOf(seat.n).geometry, coat.material);
      crown.applyMatrix4(seat.basis);
      // A mirrored place does not survive being split into a turn and a size.
      crown.matrixAutoUpdate = false;
      crown.matrix.copy(seat.basis);
      crown.castShadow = true;
      crown.receiveShadow = true;
      crown.userData = { n: seat.n };
      group.add(crown);
      return [seat.n, { seat, crown, coat }];
    }),
  );
  if (!upper) group.add(buildTongue(scale, soft));
  const gum = new THREE.Group();
  group.add(gum);
  return { upper, group, places, way, soft: gum };
}

/** Joins two units of a bridge. */
function link(a: Seat, b: Seat, upper: boolean, mat: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat);
  mesh.position.copy(a.at).add(b.at).multiplyScalar(0.5);
  mesh.position.y += (upper ? -1 : 1) * (a.height + b.height) * 0.2;
  mesh.scale.set(2.7, 1.7, 2.7);
  mesh.userData = { n: b.n };
  mesh.castShadow = true;
  return mesh;
}

export const clear = (group: THREE.Group) => {
  for (const o of group.children) if (o instanceof THREE.Mesh) (o as THREE.Mesh).geometry.dispose();
  group.clear();
};

/** The gum for these marks, in place of the one that is there. */
export function* layGum(jaw: Jaw, marks: MouthMarks, coats: Coats, keepsEnds = false): Steps<void> {
  const { upper, places, way, soft } = jaw;
  const formAt = (n: number) => formOf(marks[n] ?? NO_MARKS);
  const seats = [...places.values()].map((p) => p.seat);
  const { geometry, inner } = buildRidge(upper, seats, formAt, way, false, keepsEnds);
  yield;
  const ridge = new THREE.Mesh(geometry, coats.gum);
  ridge.name = 'ridge';
  ridge.castShadow = true;
  ridge.receiveShadow = true;
  pressInParts(ridge);
  const roof = buildRoof(upper, inner, upper ? coats.gum : coats.soft);
  clear(soft);
  soft.add(ridge, roof);
  for (const b of seats) {
    const form = formAt(b.n);
    if (form.implant) {
      const planned = form.implant === 'planned';
      const mesh = new THREE.Mesh(implantOf(planned), planned ? coats.metalPlan : coats.metal);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(b.basis);
      mesh.castShadow = true;
      mesh.userData = { n: b.n };
      soft.add(mesh);
    }
  }
  for (const link of linksOf(jaw, marks, coats)) soft.add(link);
}

/** What joins the units of each bridge. */
export function linksOf(
  { places, upper }: Jaw,
  marks: MouthMarks,
  coats: Pick<Coats, 'link' | 'linkPlan'>,
): THREE.Mesh[] {
  const formAt = (n: number) => formOf(marks[n] ?? NO_MARKS);
  const seats = [...places.values()].map((p) => p.seat);
  return seats.slice(1).flatMap((b, i) => {
    const a = seats[i]!;
    const [before, form] = [formAt(a.n), formAt(b.n)];
    if (!before.bridge || !form.bridge || !(before.pontic || form.pontic)) return [];
    const planned = before.bridge === 'planned' || form.bridge === 'planned';
    return [link(a, b, upper, planned ? coats.linkPlan : coats.link)];
  });
}

/** What needs no new shape: the paint, and which crowns stand. */
export function paintTeeth(jaw: Jaw, marks: MouthMarks) {
  for (const [n, { crown, coat }] of jaw.places) {
    const m = marks[n] ?? NO_MARKS;
    coat.set(m);
    crown.visible = stands(formOf(m)) || (m.implantPlan && m.crownPlan);
  }
}

export function endJaw(jaw: Jaw) {
  jaw.group.removeFromParent();
  clear(jaw.soft);
  // A crown's shape is kept for the next mouth; only this mouth's copy on the graphics card goes.
  jaw.group.traverse((o) => {
    if (o instanceof THREE.Mesh) (o as THREE.Mesh).geometry.dispose();
  });
  for (const p of jaw.places.values()) p.coat.material.dispose();
}
export const listOf = (jaw: Jaw) => jaw.places.keys();
export const isIn = (jaw: Jaw, n: number) => isUpper(n) === jaw.upper;
