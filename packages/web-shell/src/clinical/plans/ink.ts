// What was drawn on a signing pad, as the routes take it (slices B-02-03, B-02-10).
import { isSignature } from '@shifa/dental-plans';
import type { SignPadStroke } from '@shifa/ui';

const pointsOf = ({ points }: SignPadStroke): [number, number][] =>
  points.flatMap((x, at) => (at % 2 === 0 ? [[x, points[at + 1] ?? 0] as [number, number]] : []));

/** More than a dot or a tick: the server's own rule. */
export const isInked = (ink: readonly SignPadStroke[]): boolean => isSignature(ink.map(pointsOf));
export const strokesOf = (ink: readonly SignPadStroke[]) => ({
  strokes: ink.map(({ points }) => ({ points: [...points] })),
});
