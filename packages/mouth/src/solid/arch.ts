// Where the teeth of one jaw stand: along the arch, with their crowns meeting at one height.
import { type Dentition, isMilk, isUpper } from '@shifa/dental-chart';
import { isRight, shapeOf } from '@shifa/tooth-art';
import * as THREE from 'three';
import { crownOf } from './crown.ts';
import { clamp, V } from './maths.ts';
import type { Seat } from './types.ts';

/** Half an arch as points from the midline to the back: distance to the side, depth from the front. */
const ARCH = {
  upper: [
    [0, 0],
    [6, 0.9],
    [11.6, 3.6],
    [16.6, 8.2],
    [20.6, 14.6],
    [23.4, 21.6],
    [25.8, 30],
    [27.6, 39.5],
    [28.4, 48],
    [28.2, 60],
  ],
  lower: [
    [0, 0],
    [4.5, 0.5],
    [9, 2.5],
    [13.4, 6.6],
    [17.4, 13],
    [20.6, 20],
    [23.6, 29],
    [26.2, 39.5],
    [28, 50],
    [28.6, 62],
  ],
} as const;
/** The jaw of a child is smaller. */
export const jawScale = (dentition: Dentition) => (dentition === 'primary' ? 0.76 : 1);
/** How far each tooth leans outwards, from the midline to the back, in degrees. */
const LEAN = {
  upper: [0, 14, 12, 7, 2, -1, -4, -6, -8],
  lower: [0, 8, 7, 3, -3, -6, -10, -13, -15],
} as const;
const STEPS = 600;
/** Neighbours touch. */
const TOUCH = 0.985;

export interface Way {
  p: THREE.Vector3;
  /** Along the arch, and out of it. */
  t: THREE.Vector3;
  n: THREE.Vector3;
}
/** A place on the arch: above 0 is the patient's left, at the viewer's right. */
export function archWay(upper: boolean, scale: number): (s: number) => Way {
  const line = (upper ? ARCH.upper : ARCH.lower).map(([x, d]) => V(x * scale, 0, -d * scale));
  const half = new THREE.CatmullRomCurve3(line, false, 'centripetal');
  const pts = half.getSpacedPoints(STEPS);
  const total = half.getLength();
  return (s) => {
    const a = clamp(Math.abs(s) / total) * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(a));
    const p = pts[i]!.clone().lerp(pts[i + 1]!, a - i);
    const t = pts[i + 1]!.clone()
      .sub(pts[Math.max(0, i - 1)]!)
      .normalize();
    const n = V(t.z, 0, -t.x);
    if ((n.z < 0 && a < 60) || (n.x < 0 && a >= 60)) n.multiplyScalar(-1);
    if (s < 0) for (const v of [p, t, n]) v.x *= -1;
    return { p, t, n };
  };
}

/** The seats of the teeth of one jaw, `list` from the patient's right to left. */
export function seatTeeth(list: readonly number[], way: (s: number) => Way): Seat[] {
  const seats: Seat[] = [];
  for (const right of [true, false]) {
    let s = 0;
    const side = list.filter((n) => isRight(n) === right);
    for (const n of right ? side.toReversed() : side) {
      const seat = seatOf(n, s, way);
      s += seat.half * 2;
      seats.push(seat);
    }
  }
  return seats.sort((a, b) => a.s - b.s);
}
/** How far along the arch a tooth reaches. */
function wideOf(n: number): number {
  const xs = shapeOf(n).occlusal.map((p) => p[0]);
  return (Math.max(...xs) - Math.min(...xs)) * TOUCH;
}
/** The tooth `n` in the place of another, not wider than that one. */
export function seatInstead(n: number, place: Seat, way: (s: number) => Way): Seat {
  const size = Math.min(1, (place.half * 2) / wideOf(n));
  return seatOf(n, Math.abs(place.s) - (wideOf(n) * size) / 2, way, size);
}
/** One tooth that begins at `from` along the arch; `size`: drawn smaller than it is. */
function seatOf(n: number, from: number, way: (s: number) => Way, size = 1): Seat {
  const upper = isUpper(n);
  const dir = upper ? -1 : 1;
  const i = n % 10;
  const shape = shapeOf(n);
  const ys = shape.occlusal.map((p) => p[1]);
  const w = wideOf(n) * size;
  const mid = (from + w / 2) * (isRight(n) ? -1 : 1);
  const { p, t, n: out } = way(mid);
  const height = crownOf(n).height * size;
  // Milk teeth stand upright.
  const lean = LEAN[upper ? 'upper' : 'lower'][i] ?? 0;
  const tilt = THREE.MathUtils.degToRad(isMilk(n) ? lean * 0.4 : lean);
  const up = V(0, dir, 0)
    .multiplyScalar(Math.cos(tilt))
    .addScaledVector(out, Math.sin(tilt))
    .normalize();
  const o = out.clone().addScaledVector(up, -out.dot(up)).normalize();
  const front = i <= 3 ? 1 : i === 4 ? 0.4 : 0;
  const rise =
    -dir * height * Math.cos(tilt) +
    (upper ? 0.45 : -0.45) * Math.max(0, i - 6) +
    (upper ? -0.7 : 1.3) * front;
  const neck = p
    .clone()
    .setY(rise)
    .addScaledVector(out, -Math.sin(tilt) * height * 0.6);
  return {
    n,
    kind: shape.kind,
    at: neck,
    out: o,
    s: mid,
    half: w / 2,
    height,
    deepB: -Math.min(...ys) * size,
    deepL: Math.max(...ys) * size,
    basis: new THREE.Matrix4()
      .makeBasis(t.clone().multiplyScalar(-1), o, up)
      .scale(V(size, size, size))
      .setPosition(neck),
  };
}
