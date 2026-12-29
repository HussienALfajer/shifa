// Where each tooth stands on a drawn arch: along half an ellipse, each as wide as it is.
import { toothArt } from '@shifa/tooth-art';

export interface Place {
  readonly x: number;
  readonly y: number;
  /** Degrees: the cheek side looks outwards. */
  readonly turn: number;
}
const GAP = 5;
const STEPS = 720;
/** Half an ellipse about as wide as it is deep; stretched to the teeth it carries. */
const DEEP = 1.28;
const at = (i: number) => {
  const a = Math.PI + (Math.PI * i) / STEPS;
  return { x: Math.cos(a), y: Math.sin(a) * DEEP };
};
/** How far along the curve each step is. */
const WAY = [0];
for (let i = 1; i <= STEPS; i++) {
  const [p, q] = [at(i - 1), at(i)];
  WAY.push((WAY[i - 1] ?? 0) + Math.hypot(q.x - p.x, q.y - p.y));
}

/** `teeth`: of one arch, from the patient's right to the left; and the sheet they fill. */
export function placesOn(
  teeth: readonly number[],
  upper: boolean,
): { places: Place[]; w: number; h: number } {
  const wide = teeth.map((n) => toothArt(n).half * 2 + GAP);
  const total = wide.reduce((a, b) => a + b, 0);
  const size = total / (WAY[STEPS] ?? 1);
  let gone = 0;
  const places = wide.map((w): Place => {
    const middle = gone + w / 2;
    gone += w;
    const i = Math.max(
      1,
      WAY.findIndex((d) => d * size >= middle),
    );
    const [p, q] = [at(i - 1), at(Math.min(STEPS, i + 1))];
    const here = at(i);
    const turn = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
    return {
      x: here.x * size,
      y: here.y * size * (upper ? 1 : -1),
      turn: upper ? turn : -turn,
    };
  });
  return { places, w: size * 2, h: size * DEEP };
}
