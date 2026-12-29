// Where an impacted tooth lies while it is explained: deeper, towards the root, and leaning on the
// tooth in front of it, on every side of both jaws.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { archWay, seatTeeth } from '../src/solid/arch.ts';
import type { ToldMouth } from '../src/solid/told/mouth.ts';
import { sink } from '../src/solid/told/open.ts';

const RIGHT = [8, 7, 6, 5, 4, 3, 2, 1];
const jawOf = (right: number, left: number) => [
  ...RIGHT.map((n) => right * 10 + n),
  ...RIGHT.toReversed().map((n) => left * 10 + n),
];

it.each([18, 28, 38, 48])('tooth %i', (n) => {
  const upper = n < 30;
  const list = upper ? jawOf(1, 2) : jawOf(4, 3);
  const seats = new Map(seatTeeth(list, archWay(upper, 1)).map((s) => [s.n, s]));
  const seat = seats.get(n);
  const ahead = seats.get(n - 1);
  if (!seat || !ahead) throw new Error('no seat');
  const crown = new THREE.Object3D();
  crown.matrix.copy(seat.basis);
  const place = { seat, crown, jaw: { roots: new Map() } };
  const undo = sink({ places: new Map([[n, place]]), marks: {} } as unknown as ToldMouth, n);
  const axis = (m: THREE.Matrix4) => new THREE.Vector3(0, 0, 1).transformDirection(m);
  const at = new THREE.Vector3().setFromMatrixPosition(crown.matrix);
  // The crown of an upper tooth points down.
  expect((at.y - seat.at.y) * (upper ? 1 : -1)).toBeGreaterThan(5);
  const forwards = ahead.at.clone().sub(seat.at).normalize();
  const leans = axis(crown.matrix).dot(forwards) - axis(seat.basis).dot(forwards);
  expect(leans).toBeGreaterThan(0.25);
  expect(leans).toBeLessThan(0.6);
  undo?.();
  expect(crown.matrix.equals(seat.basis)).toBe(true);
});
