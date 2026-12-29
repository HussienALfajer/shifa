// A whole mouth to explain with: the teeth with their roots, the gum that can be made clear, the bone
// under it. There are two of them, as it is now and as it will be, with the same coats.
import type { Teeth } from '@shifa/dental-chart';
import * as THREE from 'three';
import { type MouthMarks, NO_MARKS } from '../../marks.ts';
import { jawScale } from '../arch.ts';
import { ACROSS, buildRidge, LENGTH, middleOf, RIDGE_CORNERS } from '../gum.ts';
import {
  clear as clearGroup,
  formOf,
  type Jaw,
  linksOf,
  type Place,
  paintTeeth,
  raiseTeeth,
  type Steps,
} from '../jaw.ts';
import { buildLid, buildRoof } from '../roof.ts';
import type { ToldCoats } from './coats.ts';
import { implantRoot, rootsOf } from './root.ts';

export interface ToldJaw extends Jaw {
  readonly ridge: THREE.Mesh;
  readonly solid: THREE.BufferGeometry;
  readonly glass: THREE.BufferGeometry;
  readonly bone: THREE.Mesh;
  readonly lid: THREE.Mesh;
  /** The palate or the floor of the mouth, and the tongue. */
  readonly rest: readonly THREE.Object3D[];
  readonly links: readonly THREE.Mesh[];
  readonly roots: ReadonlyMap<number, THREE.Mesh>;
}
export interface ToldPlace extends Place {
  readonly jaw: ToldJaw;
}
export interface ToldMouth {
  readonly group: THREE.Group;
  readonly jaws: readonly ToldJaw[];
  readonly places: ReadonlyMap<number, ToldPlace>;
  readonly marks: MouthMarks;
  /** 1 for an adult's jaw, less for a child's. */
  readonly size: number;
}

/** The bone is the same ridge, drawn in towards its own middle. */
function boneOf(glass: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const b = glass.clone();
  const p = b.getAttribute('position');
  for (let i = 0; i <= LENGTH; i++) {
    const row = i * ACROSS;
    const [x, z] = middleOf((c) => [p.getX(row + c), p.getZ(row + c)]);
    for (let k = row; k < row + ACROSS; k++) {
      const [dx, dz] = [p.getX(k) - x, p.getZ(k) - z];
      const f = Math.max(0, 1 - 0.6 / Math.max(0.01, Math.hypot(dx, dz)));
      p.setXYZ(k, x + dx * f, p.getY(k), z + dz * f);
    }
  }
  b.setDrawRange(0, RIDGE_CORNERS);
  b.computeVertexNormals();
  const bone = new THREE.Mesh(b, mat);
  bone.renderOrder = 2;
  bone.visible = false;
  return bone;
}

function rootOf(n: number, jaw: Jaw, marks: MouthMarks, coats: ToldCoats): THREE.Mesh | null {
  const m = marks[n] ?? NO_MARKS;
  if (!m.implant && (m.pontic || formOf(m).gone)) return null;
  const place = jaw.places.get(n);
  if (!place) return null;
  const root = m.implant
    ? new THREE.Mesh(implantRoot(), coats.metal)
    : new THREE.Mesh(rootsOf(n), coats.root);
  root.matrixAutoUpdate = false;
  root.matrix.copy(place.seat.basis);
  root.castShadow = true;
  root.receiveShadow = true;
  root.userData = { n };
  return root;
}

function* raiseJaw(
  teeth: Teeth,
  upper: boolean,
  marks: MouthMarks,
  coats: ToldCoats,
): Steps<ToldJaw> {
  const jaw = yield* raiseTeeth(teeth, upper, coats.soft, true);
  yield;
  const seats = [...jaw.places.values()].map((p) => p.seat);
  const shape = buildRidge(upper, seats, (n) => formOf(marks[n] ?? NO_MARKS), jaw.way, true);
  yield;
  const { geometry: solid, inner, deep } = shape;
  if (!deep) throw new Error('the ridge has no depth');
  const ridge = new THREE.Mesh(solid, coats.gum);
  ridge.name = 'ridge';
  ridge.castShadow = true;
  ridge.receiveShadow = true;
  const roof = buildRoof(upper, inner, upper ? coats.gum : coats.soft);
  const lid = buildLid(deep.base, coats.gum);
  yield;
  const bone = boneOf(deep.clear, coats.bone);
  yield;
  const roots = new Map<number, THREE.Mesh>();
  for (const { n } of seats) {
    const root = rootOf(n, jaw, marks, coats);
    if (root) roots.set(n, root);
    yield;
  }
  const links = linksOf(jaw, marks, coats);
  // The tongue lies in the jaw already, beside the crowns and the group of the gum.
  const crowns = new Set<THREE.Object3D>([...jaw.places.values()].map((p) => p.crown));
  const rest = [roof, ...jaw.group.children.filter((o) => o !== jaw.soft && !crowns.has(o))];
  jaw.soft.add(ridge, lid, roof, bone, ...links, ...roots.values());
  paintTeeth(jaw, marks);
  return { ...jaw, ridge, solid, glass: deep.clear, bone, lid, rest, links, roots };
}

export function* raiseMouth(teeth: Teeth, marks: MouthMarks, coats: ToldCoats): Steps<ToldMouth> {
  const jaws = [
    yield* raiseJaw(teeth, true, marks, coats),
    yield* raiseJaw(teeth, false, marks, coats),
  ];
  const group = new THREE.Group();
  group.add(...jaws.map((j) => j.group));
  const places = new Map(
    jaws.flatMap((jaw) => [...jaw.places].map(([n, p]) => [n, { ...p, jaw }] as const)),
  );
  return { group, jaws, places, marks, size: jawScale(teeth.dentition) };
}

/** With the gum clear the roots, the implants and the bone are seen. */
export function reveal({ jaws }: ToldMouth, clear: boolean, coats: ToldCoats) {
  for (const j of jaws) {
    j.bone.visible = clear;
    for (const root of j.roots.values()) root.receiveShadow = !clear;
    j.ridge.geometry = clear ? j.glass : j.solid;
    j.ridge.material = clear ? coats.gumGlass : coats.gum;
    j.ridge.castShadow = !clear;
    for (const o of j.rest) o.visible = !clear;
  }
}

export function endMouth({ group, jaws }: ToldMouth) {
  group.removeFromParent();
  for (const j of jaws) {
    j.solid.dispose();
    j.glass.dispose();
    clearGroup(j.soft);
    // The shapes of crowns and roots are kept; only this mouth's copy on the graphics card goes.
    j.group.traverse((o) => {
      if (o instanceof THREE.Mesh) (o as THREE.Mesh).geometry.dispose();
    });
    for (const p of j.places.values()) p.coat.material.dispose();
  }
}
