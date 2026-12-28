// The mouth as a visit records it: the chart of S8, and beside each record who made it, when, in
// which visit, and what more is known. Pure, so that the rules can be tested.
import { SURFACES, type Surface } from '../art/tooth.ts';
import { endPlanned, recordOn } from '../dental/done.ts';
import {
  addBridge,
  allTeeth,
  archTeeth,
  bridgesAt,
  type Chart,
  type Entry,
  entries,
  has,
  isGone,
  type Layer,
  record,
  removeBridge,
  type SurfaceItem,
  toggleSurfaces,
  toggleWhole,
  type Whole,
  whyNoBridge,
  whyNot,
} from '../dental/model.ts';
import { surfaceName } from '../words.ts';
import { type AnyItem, type ExtraItem, FACE, isFinding, nameOf } from './catalogue.ts';

export const TODAY = '28/12/2026';
export interface Fact {
  by: string;
  date: string;
  /** Recorded in the visit that is open: only this can still be taken off. */
  now: boolean;
  /** The day a treatment was done in this clinic. */
  done?: string;
  detail?: string;
  /** Why a tooth is to be extracted. */
  reason?: string;
  referred?: boolean;
  /** Its treatment was done in this clinic, though not by a plan. */
  here?: boolean;
}
export interface Extra {
  id: number;
  n: number;
  item: ExtraItem;
  layer: Layer;
}
export type Area = 'الفم كله' | 'الفك العلوي' | 'الفك السفلي';
/** On an arch or the whole mouth: scaling, a denture. */
export interface Wide {
  id: number;
  item: 'scaling' | 'full' | 'partial';
  area: Area;
  layer: Layer;
}
export interface Ended {
  n: number;
  words: string;
  why: string;
  by: string;
  date: string;
}
export interface Mouth {
  chart: Chart;
  extras: readonly Extra[];
  wide: readonly Wide[];
  facts: Readonly<Record<string, Fact>>;
  notes: Readonly<Record<number, string>>;
  diagnoses: Readonly<Record<number, readonly string[]>>;
  ended: readonly Ended[];
  next: number;
}
export const WIDE_NAME = {
  scaling: 'إزالة القلح والتلميع',
  full: 'جهاز كامل متحرك',
  partial: 'جهاز جزئي متحرك',
} as const;

const keyOf = (n: number, e: Entry) => `${String(n)}:${e.key}`;
const bridgeKey = (id: number) => `b${String(id)}`;
const extraKey = (id: number) => `x${String(id)}`;
const wideKey = (id: number) => `w${String(id)}`;

const keysOf = (chart: Chart) =>
  new Set([
    ...Object.entries(chart.teeth).flatMap(([n, t]) => entries(t).map((e) => keyOf(Number(n), e))),
    ...chart.bridges.map((b) => bridgeKey(b.id)),
  ]);

export const startMouth = (chart: Chart): Mouth => ({
  chart,
  extras: [],
  wide: [],
  facts: {},
  notes: {},
  diagnoses: {},
  ended: [],
  next: 1,
});

/** The chart changed: what is new is signed with who and when; what went takes its facts along. */
export function withChart(m: Mouth, chart: Chart, fact: Fact): Mouth {
  const [old, now] = [keysOf(m.chart), keysOf(chart)];
  const facts = Object.fromEntries(
    Object.entries(m.facts).filter(([k]) => !old.has(k) || now.has(k)),
  );
  for (const k of now) if (!old.has(k)) facts[k] = fact;
  // A sign says something of a tooth that is there; what was seen on an extracted one ends with it.
  const left = (x: Extra) =>
    isGone(record(m.chart, x.n)) || !isGone(record(chart, x.n)) || x.item === 'keeper';
  return { ...m, chart, facts, extras: m.extras.filter(left) };
}

/** One line of what is recorded, whatever it is made of. */
export interface Line {
  key: string;
  n: number;
  item: AnyItem;
  layer: Layer;
  name: string;
  surfaces: readonly Surface[];
  /** The other teeth of a bridge. */
  teeth?: readonly number[];
  fact: Fact | undefined;
}
export function linesOf(m: Mouth, n: number): Line[] {
  const bridges = bridgesAt(m.chart, n).map(({ bridge, role }): Line => {
    const key = bridgeKey(bridge.id);
    return {
      key,
      n,
      item: 'bridge',
      layer: bridge.layer,
      name: role === 'pontic' ? 'دمية في جسر' : 'دعامة جسر',
      surfaces: [],
      teeth: bridge.units.map((u) => u.n),
      fact: m.facts[key],
    };
  });
  const core = entries(record(m.chart, n)).map(
    (e): Line => ({
      key: keyOf(n, e),
      n,
      item: e.item,
      layer: e.layer,
      name: nameOf(e.item, e.layer),
      surfaces: e.surfaces,
      fact: m.facts[keyOf(n, e)],
    }),
  );
  const extra = m.extras
    .filter((x) => x.n === n)
    .map(
      (x): Line => ({
        key: extraKey(x.id),
        n,
        item: x.item,
        layer: x.layer,
        name: nameOf(x.item, x.layer),
        surfaces: [],
        fact: m.facts[extraKey(x.id)],
      }),
    );
  return [...bridges, ...core, ...extra];
}
/** What was on these teeth and is no more. */
export const lostLines = (from: Mouth, to: Mouth, on: readonly number[]): Line[] =>
  on.flatMap((n) => {
    const left = new Set(linesOf(to, n).map((l) => l.key));
    return linesOf(from, n).filter((l) => !left.has(l.key));
  });
export const wideFact = (m: Mouth, w: Wide) => m.facts[wideKey(w.id)];

/** How a record stands, in the dentist's words (criterion 11). */
export function statusOf(l: Pick<Line, 'item' | 'layer' | 'fact'>): string {
  if (l.layer === 'planned') return l.fact?.referred ? 'مخطط له، محوّل إلى طبيب آخر' : 'مخطط له';
  if (l.fact?.done) return `تم هنا ${l.fact.done}`;
  if (isFinding(l.item) || l.item === 'extracted') return l.fact ? `سُجّل ${l.fact.date}` : '';
  return l.fact?.here ? 'موجود، عُمل في عيادتنا' : 'موجود من قبل';
}

export function whyNotExtra(
  m: Mouth,
  n: number,
  layer: Layer,
  item: ExtraItem,
): string | undefined {
  const t = record(m.chart, n);
  const child = n > 50;
  if (has(t.existing, 'implant')) return 'مكان السن زرعة';
  if (item === 'keeper')
    return isGone(t) || layer === 'planned' ? undefined : 'حافظ المسافة يوضع مكان سن مقلوع أو ساقط';
  // An unerupted tooth is not seen in the mouth, and still is there.
  if (isGone(t) && !(item === 'impacted' && has(t.existing, 'missing')))
    return 'السن غير موجود في الفم';
  if (item === 'pulpotomy' && !child && layer === 'planned' && has(t.existing, 'rootCanal'))
    return 'عصب السن معالج من قبل';
  if (m.extras.some((x) => x.n === n && x.item === item && x.layer === layer)) return 'مسجّل من قبل';
  return undefined;
}
export function addExtra(m: Mouth, n: number, layer: Layer, item: ExtraItem, fact: Fact): Mouth {
  if (whyNotExtra(m, n, layer, item)) return m;
  const id = m.next;
  // Done, it ends its plan.
  const extras = m.extras.filter(
    (x) => !(x.n === n && x.item === item && x.layer === 'planned' && layer === 'existing'),
  );
  return {
    ...m,
    extras: [...extras, { id, n, item, layer }],
    facts: { ...m.facts, [extraKey(id)]: fact },
    next: id + 1,
  };
}
export function addWide(m: Mouth, w: Omit<Wide, 'id'>, fact: Fact): Mouth {
  const id = m.next;
  return {
    ...m,
    wide: [...m.wide, { ...w, id }],
    facts: { ...m.facts, [wideKey(id)]: fact },
    next: id + 1,
  };
}

export const setFact = (m: Mouth, key: string, change: Partial<Fact>): Mouth => {
  const old = m.facts[key];
  return old ? { ...m, facts: { ...m.facts, [key]: { ...old, ...change } } } : m;
};

/** «تم اليوم»: the plan becomes what is in the mouth, with its date; it is the same record. */
export function doneToday(m: Mouth, l: Line, by: string, date = TODAY): Mouth | string {
  const fact: Fact = { ...(l.fact ?? { by, date, now: true }), by, date, now: true, done: date };
  if (l.key.startsWith('x')) {
    const id = Number(l.key.slice(1));
    return {
      ...m,
      extras: m.extras.map((x) => (x.id === id ? { ...x, layer: 'existing' } : x)),
      facts: { ...m.facts, [l.key]: fact },
    };
  }
  if (l.key.startsWith('b')) {
    const old = m.chart.bridges.find((b) => bridgeKey(b.id) === l.key);
    if (!old) return m;
    const why = whyNoBridge(m.chart, 'existing', old.units);
    if (why) return why;
    const built = addBridge(m.chart, 'existing', old.units);
    return withChart(m, endPlanned(built, built.bridges.at(-1)), fact);
  }
  const item = l.item as SurfaceItem | Whole;
  const why = whyNot(m.chart, l.n, 'existing', item);
  if (why) return why;
  let next = recordOn(m.chart, l.n, 'existing', item, l.surfaces);
  const left = entries(record(next, l.n)).find((e) => e.key === `planned-${item}`);
  if (left) next = off(next, l.n, left);
  return withChart(m, next, fact);
}
export function doneWide(m: Mouth, id: number, by: string): Mouth {
  return {
    ...m,
    wide: m.wide.map((w) => (w.id === id ? { ...w, layer: 'existing' } : w)),
    facts: { ...m.facts, [wideKey(id)]: { by, date: TODAY, now: true, done: TODAY } },
  };
}
export const dropWide = (m: Mouth, id: number): Mouth => ({
  ...m,
  wide: m.wide.filter((w) => w.id !== id),
});

const off = (chart: Chart, n: number, e: Pick<Entry, 'layer' | 'item' | 'surfaces'>): Chart =>
  e.surfaces.length > 0
    ? toggleSurfaces(chart, n, e.layer, e.surfaces, e.item as SurfaceItem)
    : toggleWhole(chart, n, e.layer, e.item as Whole);

/** Takes a line off. A record of a signed visit is never taken off: it is ended with a reason. */
export function takeOff(m: Mouth, l: Line, by: string, why?: string): Mouth {
  const on = l.surfaces.map((s) => surfaceName(l.n, s)).join('، ');
  const words = `${l.name}${l.layer === 'planned' ? ' مخطط له' : ''}${on === '' ? '' : `، ${on}`}`;
  const ended = why ? [...m.ended, { n: l.n, words, why, by, date: TODAY }] : m.ended;
  if (l.key.startsWith('x'))
    return { ...m, ended, extras: m.extras.filter((x) => extraKey(x.id) !== l.key) };
  const chart = l.key.startsWith('b')
    ? removeBridge(m.chart, Number(l.key.slice(1)))
    : off(m.chart, l.n, { layer: l.layer, item: l.item as SurfaceItem, surfaces: [...l.surfaces] });
  return chart === m.chart ? m : { ...withChart(m, chart, { by, date: TODAY, now: true }), ended };
}

/** What the drawing shows for the extras: a steel crown is a crown, a veneer a covered face. */
export function drawn(m: Mouth): Chart {
  let { chart } = m;
  const add = (n: number, layer: Layer, change: (c: Chart) => Chart) => {
    if (!isGone(record(chart, n)) && !has(record(chart, n)[layer], 'crown')) chart = change(chart);
  };
  for (const x of m.extras) {
    const face = FACE[x.item];
    if (x.item === 'steel') add(x.n, x.layer, (c) => toggleWhole(c, x.n, x.layer, 'crown'));
    if (face)
      add(x.n, x.layer, (c) =>
        record(c, x.n)[x.layer].surfaces.B?.includes('filling')
          ? c
          : toggleSurfaces(c, x.n, x.layer, face, 'filling'),
      );
  }
  return chart;
}

export interface Sign {
  sign: ExtraItem | 'note';
  planned: boolean;
}
/** The small signs beside a tooth's number. */
export function signsOf(m: Mouth): Readonly<Record<number, readonly Sign[]>> {
  const out: Record<number, Sign[]> = {};
  for (const x of m.extras)
    (out[x.n] ??= []).push({ sign: x.item, planned: x.layer === 'planned' });
  for (const [n, text] of Object.entries(m.notes))
    if (text !== '') (out[Number(n)] ??= []).push({ sign: 'note', planned: false });
  return out;
}

/** Every plan of the mouth, the teeth in the order of the arches. */
export const plansOf = (m: Mouth): Line[] => {
  const seen = new Set<string>();
  return allTeeth(m.chart)
    .flatMap((n) => linesOf(m, n))
    .filter((l) => {
      if (l.layer !== 'planned' || seen.has(l.key)) return false;
      seen.add(l.key);
      return true;
    });
};
export const teethOfArea = (m: Mouth, area: Area) =>
  area === 'الفم كله' ? allTeeth(m.chart) : archTeeth(m.chart, area === 'الفك العلوي');
export const surfacesWords = (n: number, on: readonly Surface[]) =>
  SURFACES.filter((s) => on.includes(s))
    .map((s) => surfaceName(n, s))
    .join('، ');
