// Every drawn tooth: the patient's right side; the left is its mirror.
import { t44, t46 } from './lower-back.ts';
import { t45, t47, t48 } from './lower-back-like.ts';
import { t41, t42, t43 } from './lower-front.ts';
import { t51, t52, t53, t54, t55, t81, t82, t83, t84, t85 } from './milk.ts';
import type { ToothShape } from './shape.ts';
import { t14, t16 } from './upper-back.ts';
import { single15, t17, t18 } from './upper-back-like.ts';
import { t11, t12, t13 } from './upper-front.ts';

/** By FDI number: quadrants 1 and 4 (permanent), 5 and 8 (primary). */
const RIGHT_TEETH: Readonly<Record<number, ToothShape>> = {
  11: t11,
  12: t12,
  13: t13,
  14: t14,
  15: single15,
  16: t16,
  17: t17,
  18: t18,
  41: t41,
  42: t42,
  43: t43,
  44: t44,
  45: t45,
  46: t46,
  47: t47,
  48: t48,
  51: t51,
  52: t52,
  53: t53,
  54: t54,
  55: t55,
  81: t81,
  82: t82,
  83: t83,
  84: t84,
  85: t85,
};

const MIRROR: Readonly<Record<number, number>> = { 2: 1, 3: 4, 6: 5, 7: 8 };
export const isRight = (n: number) => [1, 4, 5, 8].includes(Math.floor(n / 10));
/** The number its shape is drawn under. */
export const drawnAs = (n: number) => {
  const quadrant = Math.floor(n / 10);
  return (MIRROR[quadrant] ?? quadrant) * 10 + (n % 10);
};
export function shapeOf(n: number): ToothShape {
  const shape = RIGHT_TEETH[drawnAs(n)];
  if (!shape) throw new Error(`no tooth ${String(n)}`);
  return shape;
}
