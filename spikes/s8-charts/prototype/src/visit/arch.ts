// Where each tooth stands on a drawn arch: along half an ellipse, each as wide as it is.
import { toothArt } from '../art/tooth.ts';
import { archTeeth, type Chart } from '../dental/model.ts';

export interface Place {
  n: number;
  x: number;
  y: number;
  /** Degrees: the cheek side looks outwards. */
  turn: number;
}
const GAP = 5;
const STEPS = 720;
/** `rows` of teeth and the size of the sheet they fill, in tenths of a millimetre. */
export function archOf(chart: Chart, upper: boolean): { teeth: Place[]; w: number; h: number } {
  const teeth = archTeeth(chart, upper);
  const wide = teeth.map((n) => toothArt(n).half * 2 + GAP);
  const total = wide.reduce((a, b) => a + b, 0);
  // Half an ellipse about as wide as it is deep, then stretched to the teeth it carries.
  const at = (i: number) => {
    const a = Math.PI + (Math.PI * i) / STEPS;
    return { x: Math.cos(a), y: Math.sin(a) * 1.28 };
  };
  const way = [0];
  for (let i = 1; i <= STEPS; i++) {
    const [p, q] = [at(i - 1), at(i)];
    way.push((way[i - 1] ?? 0) + Math.hypot(q.x - p.x, q.y - p.y));
  }
  const size = total / (way[STEPS] ?? 1);
  let gone = 0;
  const places = teeth.map((n, k): Place => {
    const middle = gone + (wide[k] ?? 0) / 2;
    gone += wide[k] ?? 0;
    const i = Math.max(
      1,
      way.findIndex((d) => d * size >= middle),
    );
    const [p, q] = [at(i - 1), at(Math.min(STEPS, i + 1))];
    const here = at(i);
    const turn = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
    return {
      n,
      x: here.x * size,
      y: here.y * size * (upper ? 1 : -1),
      turn: upper ? turn : -turn,
    };
  });
  return { teeth: places, w: size * 2, h: size * 1.28 };
}
