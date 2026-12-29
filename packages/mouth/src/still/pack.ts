// The file a still jaw comes in: the length of its table (4 bytes), the table as JSON, and the
// pictures one after the other. The patient's app reads it in Dart
// (packages/shifa_ui/lib/src/widgets/mouth/still_jaw.dart), the clinic's preview here.

/** The width of the sheet every place in a file is measured on. */
export const WIDE = 350;
export const HIGH = { upper: 226, lower: 246 } as const;

export type Point = readonly [x: number, y: number];
export interface Cut {
  /** From the left, from the top, width and height. */
  readonly at: readonly [number, number, number, number];
  readonly bytes: Uint8Array<ArrayBuffer>;
}
interface Tooth<Part> {
  /** The middle of its chewing side, and of its place where no tooth stands. */
  readonly middle: Point;
  readonly gap: Point;
  readonly sides: Readonly<Record<'M' | 'D' | 'B' | 'L', Point>>;
  /** The line around it, and around its place. */
  readonly edge: readonly Point[];
  readonly cell: readonly Point[];
  /**
   * `fillO`, `decayM`, `crown`, `out`: paint. `gone01`: its place without it, and whether the places
   * before and after are empty too. `instead01`: its place with it, and whether those hold their other
   * tooth too. `place`: how much of each point such a picture replaces. `implant`: the metal alone.
   */
  readonly parts: Readonly<Record<string, Part>>;
  /** The tooth of the base picture whose place it takes. */
  readonly instead?: number;
}
export type StillTooth = Tooth<Cut>;
/** Where a picture lies: its place on the sheet, then its first byte and its length. */
type Row = readonly [number, number, number, number, from: number, length: number];
interface Table {
  readonly high: number;
  readonly base: Row;
  readonly teeth: Readonly<Record<string, Tooth<Row>>>;
}

const round = (v: number) => Math.round(v * 100) / 100;
const around = (p: Point): Point => [round(p[0]), round(p[1])];

export function packed({
  high,
  base,
  teeth,
}: {
  high: number;
  base: Cut;
  teeth: ReadonlyMap<number, StillTooth>;
}): Uint8Array<ArrayBuffer> {
  const pictures: Uint8Array[] = [];
  let from = 0;
  const put = ({ at, bytes }: Cut): Row => {
    const row = [at[0], at[1], at[2], at[3]].map(round) as [number, number, number, number];
    pictures.push(bytes);
    from += bytes.length;
    return [...row, from - bytes.length, bytes.length];
  };
  const table: Table = {
    high,
    base: put(base),
    teeth: Object.fromEntries(
      [...teeth].map(([n, t]) => [
        String(n),
        {
          ...t,
          middle: around(t.middle),
          gap: around(t.gap),
          sides: {
            M: around(t.sides.M),
            D: around(t.sides.D),
            B: around(t.sides.B),
            L: around(t.sides.L),
          },
          edge: t.edge.map(around),
          cell: t.cell.map(around),
          parts: Object.fromEntries(Object.entries(t.parts).map(([k, c]) => [k, put(c)])),
        },
      ]),
    ),
  };
  const words = new TextEncoder().encode(JSON.stringify(table));
  const out = new Uint8Array(4 + words.length + from);
  new DataView(out.buffer).setUint32(0, words.length);
  out.set(words, 4);
  let at = 4 + words.length;
  for (const bytes of pictures) {
    out.set(bytes, at);
    at += bytes.length;
  }
  return out;
}

export function unpacked(file: ArrayBuffer): {
  high: number;
  base: Cut;
  teeth: ReadonlyMap<number, StillTooth>;
} {
  const long = new DataView(file).getUint32(0);
  const table = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as Table;
  const cut = ([x, y, w, h, from, length]: Row): Cut => ({
    at: [x, y, w, h],
    bytes: new Uint8Array(file, 4 + long + from, length),
  });
  return {
    high: table.high,
    base: cut(table.base),
    teeth: new Map(
      Object.entries(table.teeth).map(([n, t]) => [
        Number(n),
        {
          ...t,
          parts: Object.fromEntries(Object.entries(t.parts).map(([k, row]) => [k, cut(row)])),
        },
      ]),
    ),
  };
}
