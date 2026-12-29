// The shapes of the teeth of the patient's right side, as points in millimetres from average tooth
// sizes. Pose: buccal view with the neck at y = 0, roots up (-y), crown down, mesial at +x; the
// occlusal view has buccal up (-y). Lower teeth are flipped in y, the left side in x (tooth.ts).
// Drawn by hand (spike S8, approved 2026-12-28); to change a shape, move its points.
export type Point = readonly [number, number];
export type Kind = 'molar' | 'premolar' | 'anterior';

export interface ToothShape {
  kind: Kind;
  /** The neck line's height in the middle (towards the root, so negative). */
  neck: number;
  crown: readonly Point[];
  /** Roots seen from the cheek side; each starts and ends under the crown. */
  roots: readonly (readonly Point[])[];
  /** The palatal root behind them. */
  back?: readonly Point[];
  pulp: readonly Point[];
  canals: readonly (readonly Point[])[];
  grooves: readonly (readonly Point[])[];
  occlusal: readonly Point[];
  /** The chewing surface: a scale of the outline (back teeth) or its own outline (front teeth). */
  inner: readonly [number, number] | readonly Point[];
  centre: Point;
  /** The angles that part buccal, mesial, lingual and distal: MB, DB, DL, ML. */
  corners: readonly [number, number, number, number];
  fissures: readonly (readonly Point[])[];
  /** Cusp tips for the light: x, y, radius. */
  cusps: readonly (readonly [number, number, number])[];
}

const isPair = (v: ToothShape['inner']): v is readonly [number, number] => typeof v[0] === 'number';

/** A tooth like its neighbour, wider or narrower, longer or shorter. */
export function vary(
  base: ToothShape,
  by: { x: number; crown: number; root: number; deep: number },
  own: Partial<ToothShape> = {},
): ToothShape {
  const r = (n: number) => Math.round(n * 100) / 100;
  const side = ([x, y]: Point): Point => [r(x * by.x), r(y * (y > 0 ? by.crown : by.root))];
  const top = ([x, y]: Point): Point => [r(x * by.x), r(y * by.deep)];
  return {
    ...base,
    neck: r(base.neck * by.crown),
    crown: base.crown.map(side),
    roots: base.roots.map((p) => p.map(side)),
    ...(base.back ? { back: base.back.map(side) } : {}),
    pulp: base.pulp.map(side),
    canals: base.canals.map((p) => p.map(side)),
    grooves: base.grooves.map((p) => p.map(side)),
    occlusal: base.occlusal.map(top),
    inner: isPair(base.inner) ? base.inner : base.inner.map(top),
    centre: top(base.centre),
    fissures: base.fissures.map((p) => p.map(top)),
    cusps: base.cusps.map(([x, y, s]) => [
      r(x * by.x),
      r(y * by.deep),
      r(s * Math.min(by.x, by.deep)),
    ]),
    ...own,
  };
}
