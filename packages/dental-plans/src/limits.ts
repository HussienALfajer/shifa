// How large a plan, an offer and a signature may be (spec B-02a criteria 7, 11, 13).
export const PLAN_LIMITS = {
  phases: 10,
  items: 100,
  /** Treatments for one place (criterion 7). */
  choices: { min: 2, max: 3 },
  /** Of a treatment that is not on the chart. */
  count: 50,
  offerDays: { min: 1, max: 365, usual: 30 },
} as const;

/** The box a signature is drawn in, and the least it may measure: a fifth of the box's width. */
export const SIGNATURE_BOX = { width: 600, height: 180, least: 120 } as const;
/** Of all its strokes together: more than a slow hand makes, less than costs the server a moment. */
export const SIGNATURE_POINTS = 5_000;
/** How long the strokes of a signature are together. */
export const inkOf = (strokes: readonly (readonly (readonly [number, number])[])[]): number =>
  strokes.reduce(
    (sum, stroke) =>
      sum +
      stroke.reduce((n, [x, y], at) => {
        const before = stroke[at - 1];
        return before ? n + Math.hypot(x - before[0], y - before[1]) : n;
      }, 0),
    0,
  );
export const isSignature = (
  strokes: readonly (readonly (readonly [number, number])[])[],
): boolean => inkOf(strokes) >= SIGNATURE_BOX.least;
