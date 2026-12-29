// Where on the sheet the number of a tooth and the dots of its surfaces stand, in pixels.
import { SURFACES, type Surface } from '@shifa/dental-chart';
import type * as THREE from 'three';
import type { Jaw, Place } from './jaw.ts';
import type { Sheet } from './lay.ts';
import { V } from './maths.ts';
import type { Seat } from './types.ts';

export interface Spot {
  readonly x: number;
  readonly y: number;
}
export interface ToothSpots {
  readonly number: Spot;
  readonly dots: Readonly<Record<Surface, Spot>>;
}
export type Spots = ReadonlyMap<number, ToothSpots>;

/** Where the dot of a surface stands, on the tooth's own axes: x to mesial, y to the cheek. The dots
 * between two teeth stay well inside their own tooth, or they read as the neighbour's. */
export function dotAt(
  seat: Pick<Seat, 'half' | 'deepB' | 'deepL'>,
  s: Surface,
): readonly [x: number, y: number] {
  switch (s) {
    case 'M':
      return [seat.half * 0.62, 0];
    case 'D':
      return [-seat.half * 0.62, 0];
    case 'B':
      return [0, seat.deepB + 1.1];
    case 'L':
      return [0, -seat.deepL - 1.1];
    case 'V':
      return [seat.half * 0.5, seat.deepB + 1.1];
    case 'O':
      return [0, 0];
  }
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
    return {
      number: project(seat.at.clone().addScaledVector(out, far).applyMatrix4(world)),
      dots: Object.fromEntries(SURFACES.map((s) => [s, dot(s)])) as Record<Surface, Spot>,
    };
  };
  for (const jaw of jaws) for (const [n, place] of jaw.places) spots.set(n, spot(jaw, place));
  return spots;
}
