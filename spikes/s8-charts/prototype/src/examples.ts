// Invented mouths for the drawings; no real patient.
import {
  addBridge,
  archTeeth,
  type Chart,
  emptyChart,
  toggleSurfaces,
  toggleWhole,
} from './dental/model.ts';
import { type Exam, keyOf, path, type Side } from './perio/model.ts';

const steps = (chart: Chart, ...all: ((c: Chart) => Chart)[]) => all.reduce((c, f) => f(c), chart);

export const adultMouth = (): Chart =>
  steps(
    emptyChart('permanent'),
    (c) => toggleWhole(c, 18, 'existing', 'missing'),
    (c) => toggleWhole(c, 28, 'existing', 'extracted'),
    (c) => toggleWhole(c, 48, 'planned', 'extracted'),
    (c) => toggleSurfaces(c, 16, 'existing', ['M', 'O', 'D'], 'filling'),
    (c) => toggleSurfaces(c, 14, 'existing', ['D'], 'caries'),
    (c) => toggleSurfaces(c, 14, 'planned', ['D', 'O'], 'filling'),
    (c) => toggleWhole(c, 11, 'existing', 'crown'),
    (c) => toggleSurfaces(c, 23, 'existing', ['B'], 'caries'),
    (c) => toggleWhole(c, 25, 'existing', 'extracted'),
    (c) =>
      addBridge(c, 'existing', [
        { n: 24, role: 'abutment' },
        { n: 25, role: 'pontic' },
        { n: 26, role: 'abutment' },
      ]),
    (c) => toggleSurfaces(c, 46, 'existing', ['O'], 'caries'),
    (c) => toggleWhole(c, 46, 'planned', 'rootCanal'),
    (c) => toggleWhole(c, 46, 'planned', 'crown'),
    (c) => toggleWhole(c, 44, 'existing', 'missing'),
    (c) => toggleWhole(c, 44, 'planned', 'implant'),
    (c) => toggleWhole(c, 36, 'existing', 'implant'),
    (c) => toggleWhole(c, 36, 'existing', 'crown'),
  );

export const childMouth = (): Chart =>
  steps(
    emptyChart('mixed'),
    (c) => toggleSurfaces(c, 85, 'existing', ['O', 'D'], 'caries'),
    (c) => toggleSurfaces(c, 54, 'existing', ['O'], 'filling'),
    (c) => toggleWhole(c, 74, 'planned', 'extracted'),
  );

/** Shallow in front, deeper at the molars; the same numbers every time. */
function exam(chart: Chart, extra: number, part: number): Exam {
  const way = [true, false].flatMap((upper) =>
    path(
      archTeeth(chart, upper).filter(
        (n) =>
          n < 50 &&
          !chart.teeth[n]?.existing.whole.some((w) => w === 'missing' || w === 'extracted'),
      ),
    ),
  );
  return Object.fromEntries(
    way.slice(0, Math.round(way.length * part)).map((s, i) => {
      const seat = s.n % 10;
      const between = s.site === 'C' ? 0 : 1;
      const wave = (i * 7 + s.n) % 5 === 0 ? 1 : 0;
      const spot = s.n === 16 || s.n === 17 || s.n === 27 ? 2 : 0;
      const grown =
        extra > 0 && ((s.n === 17 && s.site === 'D') || (s.n === 26 && s.site === 'M')) ? extra : 0;
      const depth = 1 + between + wave + (seat > 5 ? 1 : 0) + (between ? spot : 0) + grown;
      return [
        keyOf(s),
        {
          depth,
          margin: spot > 0 || (seat < 3 && s.side === 'buccal') ? 1 : 0,
          bleeding: depth > 3,
        },
      ];
    }),
  );
}
export const lastExam = (chart: Chart) => exam(chart, 0, 1);
/** Three teeth are still to be measured; the rest has a few pockets and some recession. */
export function openExam(chart: Chart): Exam {
  const set = (n: number, side: Side, numbers: string, margins = '000', bleeds = ''): Exam =>
    Object.fromEntries(
      (['D', 'C', 'M'] as const).map((site, i) => [
        keyOf({ n, side, site }),
        { depth: Number(numbers[i]), margin: Number(margins[i]), bleeding: bleeds.includes(site) },
      ]),
    );
  const measured = Object.entries(lastExam(chart)).filter(([k]) => !/^4[567]-/.test(k));
  return {
    ...Object.fromEntries(measured),
    ...set(17, 'buccal', '746', '000', 'DM'),
    ...set(16, 'buccal', '534', '000', 'D'),
    ...set(26, 'buccal', '335', '000', 'M'),
    ...set(37, 'buccal', '633', '000', 'D'),
    ...set(37, 'lingual', '533', '000', 'D'),
    ...Object.assign({}, ...[31, 41].map((n) => set(n, 'buccal', '323', '232', 'M'))),
    ...Object.assign({}, ...[32, 42].map((n) => set(n, 'buccal', '222', '111'))),
  } as Exam;
}

export const toddlerMouth = (): Chart =>
  steps(
    emptyChart('primary'),
    (c) => toggleSurfaces(c, 51, 'existing', ['M'], 'caries'),
    (c) => toggleSurfaces(c, 61, 'existing', ['M'], 'caries'),
  );
