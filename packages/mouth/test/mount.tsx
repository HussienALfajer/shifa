// A mouth on a page, with small marks in place of those of @shifa/ui.
import type { Surface, Teeth } from '@shifa/dental-chart';
import { useMemo, useState } from 'react';
import type { Failure } from '../src/drawing.ts';
import { type Marks, marksOf, NO_MARKS, type Recorded, signsOf } from '../src/marks.ts';
import { Mouth } from '../src/mouth.tsx';
import { ToothPicture } from '../src/picture.tsx';
import type { Drawing, Pieces } from '../src/props.ts';
import { mouthWords, toothLabel } from '../src/words.ts';
import { adult, say } from './build.ts';

export type Press = readonly [n: number, surface: Surface | null];
const PIECES: Pieces = {
  mark: (tone) => <i data-tone={tone} />,
  sign: ({ sign, planned }) => <i data-sign={sign} data-planned={planned} />,
};
const NONE: readonly Surface[] = [];

export function Page({
  drawing,
  teeth = adult,
  records = [],
  first = [],
  onPress,
  onFail = () => undefined,
  width = 900,
}: {
  drawing: Drawing;
  teeth?: Teeth;
  records?: readonly Recorded[];
  first?: readonly number[];
  onPress?: (press: Press) => void;
  onFail?: (why: Failure) => void;
  width?: number;
}) {
  const [[chosen, picked], choose] = useState<readonly [readonly number[], readonly Surface[]]>([
    first,
    NONE,
  ]);
  const [lens, setLens] = useState<HTMLCanvasElement | null>(null);
  const marks = useMemo(() => marksOf(teeth, records), [teeth, records]);
  const signs = useMemo(() => signsOf(teeth, records), [teeth, records]);
  const press = (n: number, s: Surface | null) => {
    onPress?.([n, s]);
    choose([[n], s ? [s] : NONE]);
  };
  const [n] = chosen;
  const own: Marks = (n === undefined ? undefined : marks[n]) ?? NO_MARKS;
  return (
    <main style={{ width }}>
      <Mouth
        drawing={drawing}
        teeth={teeth}
        marks={marks}
        signs={signs}
        chosen={chosen}
        picked={picked}
        lens={lens}
        words={mouthWords(say)}
        labelOf={(tooth) => toothLabel(say, tooth, records)}
        pieces={PIECES}
        onPress={press}
        onFail={onFail}
      />
      {n === undefined ? null : (
        <div style={{ width: 120 }}>
          <ToothPicture
            drawing={drawing}
            n={n}
            marks={own}
            picked={picked}
            canvas={setLens}
            onSurface={(s) => {
              press(n, s);
            }}
          />
        </div>
      )}
    </main>
  );
}

const find = (selector: string) => {
  const el = document.querySelector(selector);
  if (!el) throw new Error(`nothing is ${selector}`);
  return el;
};
export const button = (n: number) => find(`[data-tooth="${String(n)}"]`) as HTMLButtonElement;
export const canvas = () => find('.mouth-stage canvas') as HTMLCanvasElement;

const middle = (el: Element) => {
  const r = el.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2] as const;
};
/** Presses the solid tooth, so far on the way from its middle to the dot of a surface. */
export function pressSolid(n: number, s: Surface, far: number) {
  const box = button(n).closest('.mouth-place')?.parentElement;
  const dot = (of: Surface) => box?.querySelector(`[data-dot="${of}"]`);
  // The chewing side is seen as it is and has no dot: it lies between the two sides.
  const here = dot('O');
  const ends = (here ? [here, here] : [dot('M'), dot('D')]).map((el) =>
    middle(el ?? document.body),
  );
  const [x = 0, y = 0] = [0, 1].map((i) => ends.reduce((sum, p) => sum + (p[i] ?? 0) / 2, 0));
  const to = dot(s);
  const [u, v] = to ? middle(to) : [x, y];
  const at = { clientX: x + (u - x) * far, clientY: y + (v - y) * far };
  canvas().dispatchEvent(new MouseEvent('click', { bubbles: true, ...at }));
}
/** Finds a point of a surface on the flat tooth; what is given back presses there, and whatever lies
 * on top takes the press. */
export function aimFlat(n: number, s: Surface): () => void {
  const side = button(n)
    .closest('.mouth-tooth')
    ?.querySelector<SVGPathElement>(`[data-surface="${s}"]`);
  if (!side) throw new Error(`${String(n)} has no ${s}`);
  const { x, y, width, height } = side.getBoundingClientRect();
  const back = side.getScreenCTM()?.inverse();
  // Two sides of a front tooth lie a little over each other; the one drawn later is seen.
  const later = [...(side.parentElement?.querySelectorAll<SVGPathElement>('[data-surface]') ?? [])];
  later.splice(0, later.indexOf(side) + 1);
  const seen = (clientX: number, clientY: number) => {
    const point = new DOMPoint(clientX, clientY).matrixTransform(back);
    return side.isPointInFill(point) && !later.some((other) => other.isPointInFill(point));
  };
  const inside = Array.from({ length: 900 }, (_, i) => ({
    clientX: x + (width * ((i % 30) + 0.5)) / 30,
    clientY: y + (height * (Math.floor(i / 30) + 0.5)) / 30,
  })).filter(({ clientX: a, clientY: b }) =>
    // Off its edge, where the browser rounds to a neighbour.
    [-0.8, 0.8].every((d) => seen(a + d, b) && seen(a, b + d)),
  );
  const at = inside[Math.floor(inside.length / 2)];
  if (!at) throw new Error(`${String(n)} ${s} has no inside`);
  return () => {
    document
      .elementFromPoint(at.clientX, at.clientY)
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true, ...at }));
  };
}
export const pressFlat = (n: number, s: Surface) => {
  aimFlat(n, s)();
};
