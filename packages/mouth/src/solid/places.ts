// Where on the sheet the number of a tooth and the dots of its surfaces stand, in pixels.
import { SURFACES, type Surface } from '@shifa/dental-chart';
import type * as THREE from 'three';
import type { Jaw, Place } from './jaw.ts';
import { BESIDE, type Sheet } from './lay.ts';
import { V } from './maths.ts';
import type { Seat } from './types.ts';

export interface Spot {
  readonly x: number;
  readonly y: number;
}
export interface ToothSpots {
  readonly number: Spot;
  /** How many of its signs have to stand beside it: another number is where they would hang. */
  readonly beside: number;
  readonly dots: Readonly<Record<Surface, Spot>>;
}
export type Spots = ReadonlyMap<number, ToothSpots>;

/** Where the dot of a surface stands, on the tooth's own axes: x to mesial, y to the cheek. The dots
 * between two teeth stay well inside their own tooth, or they read as the neighbour's. */
export function dotAt(
  seat: Pick<Seat, 'kind' | 'half' | 'deepB' | 'deepL'>,
  s: Surface,
): readonly [x: number, y: number] {
  // The number of a front tooth stands close: its dot stays on the tooth's edge.
  const off = seat.kind === 'anterior' ? 0 : 1.1;
  switch (s) {
    case 'M':
      return [seat.half * 0.62, 0];
    case 'D':
      return [-seat.half * 0.62, 0];
    case 'B':
      return [0, seat.deepB + off];
    case 'L':
      return [0, -seat.deepL - 1.1];
    case 'V':
      return [seat.half * 0.5, seat.deepB + off];
    case 'O':
      return [0, 0];
  }
}

/** How many signs a number takes beside it, up to the sheet's edge; 0: there is room under it. */
export function besideNumber({ x, y }: Spot, numbers: readonly Spot[], w: number): number {
  const close = numbers.some((o) => o.y > y && o.y - y < 41 && Math.abs(o.x - x) < 36);
  return close ? Math.max(0, Math.floor((Math.min(x, w - x) - 15) / 21)) : 0;
}

export function spotsOf(jaws: readonly Jaw[], eye: THREE.Camera, { w, h }: Sheet): Spots {
  const spots = new Map<number, ToothSpots>();
  const project = (p: THREE.Vector3): Spot => {
    const v = p.project(eye);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  };
  const spot = (jaw: Jaw, { seat, crown }: Place): ToothSpots => {
    const world = jaw.group.matrixWorld;
    const out = V(seat.out.x, 0, seat.out.z).normalize();
    const far = seat.kind === 'anterior' ? 9.2 : 10.8;
    const dot = (s: Surface) => {
      const [x, y] = dotAt(seat, s);
      const z = seat.height * (s !== 'O' ? 0.6 : crown.visible ? 1 : 0.4);
      return project(V(x, y, z).applyMatrix4(seat.basis).applyMatrix4(world));
    };
    const number = project(seat.at.clone().addScaledVector(out, far).applyMatrix4(world));
    // On a phone the numbers of the two middle teeth would read as one.
    const apart = w <= BESIDE && seat.n % 10 === 1 ? Math.sign(number.x - w / 2) * 3 : 0;
    return {
      number: { x: number.x + apart, y: number.y },
      beside: 0,
      dots: Object.fromEntries(SURFACES.map((s) => [s, dot(s)])) as Record<Surface, Spot>,
    };
  };
  for (const jaw of jaws) for (const [n, place] of jaw.places) spots.set(n, spot(jaw, place));
  const numbers = [...spots.values()].map((s) => s.number);
  for (const [n, own] of spots)
    spots.set(n, { ...own, beside: besideNumber(own.number, numbers, w) });
  return spots;
}
