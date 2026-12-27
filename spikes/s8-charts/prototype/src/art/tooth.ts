// From the points of shapes.ts to SVG paths, for all 52 teeth.
import { type Kind, type Point, RIGHT_TEETH, type ToothShape } from './shapes.ts';

export const SURFACES = ['M', 'O', 'D', 'B', 'L'] as const;
export type Surface = (typeof SURFACES)[number];

/** A tooth ready to draw, 10 units to the millimetre. */
export interface ToothArt {
  n: number;
  kind: Kind;
  upper: boolean;
  primary: boolean;
  /** Half of the crown's largest width. */
  half: number;
  crownLength: number;
  rootLength: number;
  crown: string;
  roots: string[];
  back: string | undefined;
  pulp: string;
  canals: string[];
  grooves: string[];
  /** Where a mark on a surface shows on the crown seen from the cheek. */
  face: Record<'M' | 'D' | 'O' | 'B', string>;
  occlusal: string;
  surfaces: Record<Surface, string>;
  fissures: string[];
  cusps: { x: number; y: number; r: number }[];
  /** The middle of each side of the occlusal outline, for its name. */
  sides: Record<'M' | 'D' | 'B' | 'L', Point>;
}

const UNIT = 10;
type Place = (p: Point) => Point;
const round = (n: number) => Math.round(n * 10) / 10;
const text = (p: Point) => `${String(round(p[0]))} ${String(round(p[1]))}`;

function at(points: readonly Point[], i: number, closed: boolean): Point {
  const n = points.length;
  const k = closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i));
  return points[k] ?? [0, 0];
}

/** A smooth line through the points (Catmull-Rom, written as cubic Béziers). */
function curve(points: readonly Point[], closed: boolean, place: Place): string {
  const steps = closed ? points.length : points.length - 1;
  let d = `M${text(place(at(points, 0, closed)))}`;
  for (let i = 0; i < steps; i++) {
    const [a, b, c, e] = [-1, 0, 1, 2].map((o) => at(points, i + o, closed)) as [
      Point,
      Point,
      Point,
      Point,
    ];
    const one = place([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6]);
    const two = place([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6]);
    d += `C${text(one)} ${text(two)} ${text(place(c))}`;
  }
  return closed ? `${d}Z` : d;
}

/** The same closed line as a polygon, to measure it. */
function polygon(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    const [a, b, c, e] = [-1, 0, 1, 2].map((o) => at(points, i + o, true)) as [
      Point,
      Point,
      Point,
      Point,
    ];
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      const on = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t ** 3);
      out.push([on(0), on(1)]);
    }
  }
  return out;
}

/** Where a ray from `centre` at `degrees` leaves the polygon. */
function reach(shape: readonly Point[], centre: Point, degrees: number): Point {
  const ux = Math.cos((degrees * Math.PI) / 180);
  const uy = Math.sin((degrees * Math.PI) / 180);
  let best = 0;
  for (let i = 0; i < shape.length; i++) {
    const a = at(shape, i, true);
    const b = at(shape, i + 1, true);
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const den = ux * ey - uy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const ax = a[0] - centre[0];
    const ay = a[1] - centre[1];
    const t = (ax * ey - ay * ex) / den;
    const s = (ax * uy - ay * ux) / den;
    if (t > best && s >= -1e-6 && s <= 1 + 1e-6) best = t;
  }
  return [centre[0] + ux * best, centre[1] + uy * best];
}

function innerOutline(shape: ToothShape, outer: readonly Point[]): Point[] {
  const [first, second] = shape.inner;
  if (typeof first === 'number' && typeof second === 'number') {
    return outer.map((p): Point => [p[0] * first, p[1] * second]);
  }
  return polygon(shape.inner as readonly Point[]);
}

/** Four sectors around the chewing surface: they meet and never overlap. */
function surfacePaths(shape: ToothShape, place: Place): Record<Surface, string> {
  const outer = polygon(shape.occlusal);
  const inner = innerOutline(shape, outer);
  const [mb, db, dl, ml] = shape.corners;
  const sector = (from: number, to: number) => {
    const out: string[] = [];
    const back: string[] = [];
    for (let k = 0; k <= 16; k++) {
      const degrees = from + ((to - from) * k) / 16;
      out.push(text(place(reach(outer, shape.centre, degrees))));
      back.unshift(text(place(reach(inner, shape.centre, degrees))));
    }
    return `M${[...out, ...back].join('L')}Z`;
  };
  const chewing: string[] = [];
  for (let d = 0; d < 360; d += 6) chewing.push(text(place(reach(inner, shape.centre, d))));
  return {
    B: sector(db, mb),
    M: sector(mb, ml),
    L: sector(ml, dl),
    D: sector(dl, db + 360),
    O: `M${chewing.join('L')}Z`,
  };
}

export const quadrantOf = (n: number) => Math.floor(n / 10);
export const isUpper = (n: number) => [1, 2, 5, 6].includes(quadrantOf(n));
export const isRight = (n: number) => [1, 4, 5, 8].includes(quadrantOf(n));
export const isPrimary = (n: number) => quadrantOf(n) > 4;

const MIRROR: Readonly<Record<number, number>> = { 2: 1, 3: 4, 6: 5, 7: 8 };

function build(n: number): ToothArt {
  const q = quadrantOf(n);
  const shape = RIGHT_TEETH[(MIRROR[q] ?? q) * 10 + (n % 10)];
  if (!shape) throw new Error(`no tooth ${String(n)}`);
  const sx = isRight(n) ? UNIT : -UNIT;
  const sy = isUpper(n) ? UNIT : -UNIT;
  const place: Place = (p) => [p[0] * sx, p[1] * sy];
  const left = at(shape.crown, 0, false);
  const right = at(shape.crown, shape.crown.length - 1, false);
  const xs = shape.crown.map((p) => p[0]);
  const h = Math.max(...shape.crown.map((p) => p[1]));
  const w = Math.max(...shape.occlusal.map((p) => Math.abs(p[0])));
  const wedge = (e: number) =>
    curve(
      [
        [e * 1.1, h * 0.2],
        [e * 0.62, h * 0.3],
        [e * 0.5, h * 0.6],
        [e * 0.6, h * 0.92],
        [e * 1.1, h * 1.05],
      ],
      true,
      place,
    );
  const closed = (p: readonly Point[]) => curve(p, true, place);
  const open = (p: readonly Point[]) => curve(p, false, place);
  const outer = polygon(shape.occlusal);
  const side = (degrees: number) => place(reach(outer, shape.centre, degrees));
  return {
    n,
    kind: shape.kind,
    upper: isUpper(n),
    primary: isPrimary(n),
    half: w * UNIT,
    crownLength: h * UNIT,
    rootLength: -Math.min(...[...shape.roots, shape.back ?? []].flat().map((p) => p[1])) * UNIT,
    crown: closed([
      ...shape.crown,
      [right[0] * 0.55, shape.neck * 0.8],
      [0, shape.neck],
      [left[0] * 0.55, shape.neck * 0.8],
    ]),
    // A root's ends go under the crown, so that the neck stays narrow.
    roots: shape.roots.map((r) =>
      closed(r.map((p, i): Point => (i > 0 && i < r.length - 1 ? p : [p[0] * 0.93, 1.7]))),
    ),
    back: shape.back && closed(shape.back),
    pulp: closed(shape.pulp),
    canals: shape.canals.map(open),
    grooves: shape.grooves.map(open),
    face: {
      M: wedge(Math.max(...xs)),
      D: wedge(Math.min(...xs)),
      O: closed([
        [-w * 1.2, h * 0.8],
        [0, h * 0.72],
        [w * 1.2, h * 0.8],
        [w * 1.2, h * 1.2],
        [-w * 1.2, h * 1.2],
      ]),
      B: closed([
        [-w * 0.55, h * 0.14],
        [-w * 0.3, h * 0.03],
        [0, -h * 0.01],
        [w * 0.3, h * 0.04],
        [w * 0.6, h * 0.16],
        [w * 0.34, h * 0.27],
        [0, h * 0.31],
        [-w * 0.4, h * 0.25],
      ]),
    },
    occlusal: closed(shape.occlusal),
    surfaces: surfacePaths(shape, place),
    fissures: shape.fissures.map(open),
    cusps: shape.cusps.map(([x, y, r]) => {
      const [cx, cy] = place([x, y]);
      return { x: round(cx), y: round(cy), r: round(r * UNIT) };
    }),
    sides: { B: side(-90), L: side(90), M: side(0), D: side(180) },
  };
}

const range = (q: number, last: number) => Array.from({ length: last }, (_, i) => q * 10 + i + 1);
export const PERMANENT = [1, 2, 3, 4].flatMap((q) => range(q, 8));
export const PRIMARY = [5, 6, 7, 8].flatMap((q) => range(q, 5));

const ART = new Map([...PERMANENT, ...PRIMARY].map((n) => [n, build(n)]));

export function toothArt(n: number): ToothArt {
  const art = ART.get(n);
  if (!art) throw new Error(`no tooth ${String(n)}`);
  return art;
}
