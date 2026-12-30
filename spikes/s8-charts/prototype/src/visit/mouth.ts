// The mouth as a visit records it: the chart of S8, and beside each record who made it, when, in
// which visit, and what more is known. Pure, so that the rules can be tested.
import { SURFACES, type Surface } from '../art/tooth.ts';
import { endPlanned, recordOn } from '../dental/done.ts';
import {
  addBridge,
  allTeeth,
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
import { type AnyItem, type ExtraItem, isFinding, nameOf } from './catalogue.ts';
import type { Past, Photo } from './past.ts';

export const TODAY = '28/12/2026';
/** One event: who recorded what, and when. A tooth, layer and item can have several. */
export interface Fact {
  id?: number;
  /** The surfaces it is about; none for what is on the whole tooth. */
  on?: readonly Surface[];
  by: string;
  date: string;
  /** Recorded in the visit that is open: only this can still be taken off. */
  now: boolean;
  /** The day a treatment was done in this clinic. */
  done?: string | undefined;
  detail?: string;
  /** Why a tooth is to be extracted. */
  reason?: string;
  referred?: boolean;
  /** A treatment found in the mouth: made here before, or elsewhere. Undefined: not asked yet. */
  where?: 'here' | 'else' | undefined;
  /** Done by the doctor the patient was referred to. */
  other?: boolean;
}
export interface Extra {
  id: number;
  n: number;
  item: ExtraItem;
  layer: Layer;
}
export type Area =
  | 'الفم كله'
  | 'الفك العلوي'
  | 'الفك السفلي'
  | 'الربع العلوي الأيمن'
  | 'الربع العلوي الأيسر'
  | 'الربع السفلي الأيسر'
  | 'الربع السفلي الأيمن';
/** On an arch or the whole mouth: scaling, a denture. */
export interface Wide {
  id: number;
  item: 'scaling' | 'full' | 'partial';
  area: Area;
  layer: Layer;
}
/** Recorded wrong; replaced by a newer treatment; or not chosen when two wrote on one tooth. */
export type Why = 'wrong' | 'replaced' | 'unchosen';
export interface Ended {
  kind: Why;
  n: number;
  words: string;
  why: string;
  by: string;
  date: string;
  /** Of a record ended as wrong: who made it, and when. */
  was?: { by: string; date: string };
}
export interface Mouth {
  chart: Chart;
  extras: readonly Extra[];
  wide: readonly Wide[];
  facts: Readonly<Record<string, readonly Fact[]>>;
  /** What an extraction pushed aside comes back as it was when the extraction is taken off. */
  kept: Readonly<Record<string, readonly Fact[]>>;
  keptExtras: readonly Extra[];
  notes: Readonly<Record<number, string>>;
  diagnoses: Readonly<Record<number, readonly string[]>>;
  /** Who wrote a note or a diagnosis, and when: `note:46`, `dx:46`. */
  said: Readonly<Record<string, { by: string; date: string }>>;
  ended: readonly Ended[];
  /** What was on a tooth and gave way to what came after it, for its history. */
  past: readonly Past[];
  photos: readonly Photo[];
  /** B-03b: a canal treatment begun and not finished, by tooth: since when, and whose. */
  begun?: Readonly<Record<number, { since: string; by: string; times: string }>>;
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

/** What is there now: each key with its surfaces. */
const keysOf = (chart: Chart) =>
  new Map<string, readonly Surface[]>([
    ...Object.entries(chart.teeth).flatMap(([n, t]) =>
      entries(t).map((e) => [keyOf(Number(n), e), e.surfaces] as const),
    ),
    ...chart.bridges.map((b) => [bridgeKey(b.id), []] as const),
  ]);

export const startMouth = (chart: Chart): Mouth => ({
  chart,
  extras: [],
  wide: [],
  facts: {},
  kept: {},
  keptExtras: [],
  notes: {},
  diagnoses: {},
  said: {},
  ended: [],
  past: [],
  photos: [],
  next: 1,
});

const cut = (all: readonly Fact[], gone: readonly Surface[]): Fact[] =>
  all.flatMap((f) => {
    if (!f.on || f.on.length === 0) return [f];
    const on = f.on.filter((x) => !gone.includes(x));
    return on.length > 0 ? [{ ...f, on }] : [];
  });
/** The chart changed: each thing new is an event of its own; what went is kept with its events.
 * `back`: something was taken off, so what returns is what it was and not a new record. */
export function withChart(m: Mouth, chart: Chart, fact: Fact, back = false): Mouth {
  const [old, now] = [keysOf(m.chart), keysOf(chart)];
  const facts: Record<string, readonly Fact[]> = { ...m.facts };
  const kept: Record<string, readonly Fact[]> = { ...m.kept };
  let { next } = m;
  const sign = (on: readonly Surface[]): Fact => ({ ...fact, id: next++, on });
  for (const [key, was] of old) {
    const is = now.get(key);
    const gone = is ? was.filter((x) => !is.includes(x)) : was;
    if (is && gone.length === 0) continue;
    kept[key] = facts[key] ?? [];
    if (is) facts[key] = cut(facts[key] ?? [], gone);
    else Reflect.deleteProperty(facts, key);
  }
  for (const [key, is] of now) {
    const was = old.get(key);
    const more = was ? is.filter((x) => !was.includes(x)) : is;
    if (was && more.length === 0) continue;
    const others = SURFACES.filter((x) => !more.includes(x));
    const known = back ? cut(m.kept[key] ?? [], others) : [];
    const said = new Set(known.flatMap((f) => f.on ?? []));
    const left = more.filter((x) => !said.has(x));
    const fresh = known.length === 0 || left.length > 0 ? [sign(left)] : [];
    facts[key] = [...(was ? (facts[key] ?? []) : []), ...known, ...fresh];
  }
  // A sign says something of a tooth that is there; what was seen on an extracted one goes with it.
  const goes = (x: Extra) =>
    !isGone(record(m.chart, x.n)) && isGone(record(chart, x.n)) && x.item !== 'keeper';
  const returns = (x: Extra) => back && !isGone(record(chart, x.n));
  return {
    ...m,
    chart,
    facts,
    kept,
    next,
    extras: [...m.extras.filter((x) => !goes(x)), ...m.keptExtras.filter(returns)],
    keptExtras: [...m.keptExtras.filter((x) => !returns(x)), ...m.extras.filter(goes)],
  };
}

/** One line of what is recorded, whatever it is made of. */
export interface Line {
  /** Its own, also where one tooth has two events of the same kind. */
  key: string;
  /** What the events are filed under. */
  base: string;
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
  const each = (line: Omit<Line, 'key' | 'fact'>): Line[] => {
    const all = m.facts[line.base] ?? [];
    if (all.length === 0) return [{ ...line, key: line.base, fact: undefined }];
    return all.map((fact) => ({
      ...line,
      key: `${line.base}#${String(fact.id)}`,
      surfaces: line.surfaces.length > 0 ? (fact.on ?? line.surfaces) : [],
      fact,
    }));
  };
  const bridges = bridgesAt(m.chart, n).flatMap(({ bridge, role }) =>
    each({
      base: bridgeKey(bridge.id),
      n,
      item: 'bridge',
      layer: bridge.layer,
      name: role === 'pontic' ? 'دمية في جسر' : 'دعامة جسر',
      surfaces: [],
      teeth: bridge.units.map((u) => u.n),
    }),
  );
  const core = entries(record(m.chart, n)).flatMap((e) =>
    each({
      base: keyOf(n, e),
      n,
      item: e.item,
      layer: e.layer,
      name: nameOf(e.item, e.layer),
      surfaces: e.surfaces,
    }),
  );
  const extra = m.extras
    .filter((x) => x.n === n)
    .flatMap((x) =>
      each({
        base: extraKey(x.id),
        n,
        item: x.item,
        layer: x.layer,
        name: nameOf(x.item, x.layer),
        surfaces: [],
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
export const wideFact = (m: Mouth, w: Wide) => m.facts[wideKey(w.id)]?.[0];

/** Something somebody did, so that when and where can be asked; the rest is only seen. */
export const isTreatment = (item: AnyItem) => !isFinding(item);
/** How a record stands, in the dentist's words (criterion 11). */
export function statusOf(l: Pick<Line, 'item' | 'layer' | 'fact'>): string {
  const { fact } = l;
  if (l.layer === 'planned') return fact?.referred ? 'مخطط له، محوّل إلى طبيب آخر' : 'مخطط له';
  if (fact?.done) return fact.other ? `تم عند طبيب آخر ${fact.done}` : `تم هنا ${fact.done}`;
  if (!isTreatment(l.item)) return fact ? `سُجّل ${fact.date}` : '';
  if (fact?.where === 'here') return 'موجود، عُمل في عيادتنا';
  return fact?.where === 'else' ? 'موجود، عُمل خارج عيادتنا' : 'موجود من قبل';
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
    facts: { ...m.facts, [extraKey(id)]: [{ ...fact, id }] },
    next: id + 1,
  };
}
export function addWide(m: Mouth, w: Omit<Wide, 'id'>, fact: Fact): Mouth {
  const id = m.next;
  return {
    ...m,
    wide: [...m.wide, { ...w, id }],
    facts: { ...m.facts, [wideKey(id)]: [{ ...fact, id }] },
    next: id + 1,
  };
}

export const setFact = (m: Mouth, l: Line, change: Partial<Fact>): Mouth => ({
  ...m,
  facts: {
    ...m.facts,
    [l.base]: (m.facts[l.base] ?? []).map((f) => (f.id === l.fact?.id ? { ...f, ...change } : f)),
  },
});

const wordsOf = (l: Line) => {
  const on = l.surfaces.map((s) => surfaceName(l.n, s)).join('، ');
  return `${l.name}${l.layer === 'planned' ? ' مخطط له' : ''}${on === '' ? '' : `، ${on}`}`;
};
export const endedLine = (l: Line, kind: Why, why = ''): Ended => ({
  kind,
  n: l.n,
  words: wordsOf(l),
  why,
  by: l.fact?.by ?? '',
  date: l.fact?.date ?? '',
});

/** The newest treatment of a place takes over from the one before it, which stays readable. */
function renew(from: Mouth, m: Mouth, l: Line, base: string, fact: Fact): Mouth {
  const old = linesOf(from, l.n).filter((x) => x.base === base);
  const covered = (x: Line) => x.surfaces.every((s) => l.surfaces.includes(s));
  const rest = cut(from.facts[base] ?? [], l.surfaces).filter(() => l.surfaces.length > 0);
  const id = m.next;
  return {
    ...m,
    next: id + 1,
    facts: { ...m.facts, [base]: [...rest, { ...fact, id, on: l.surfaces }] },
    ended: [...m.ended, ...old.filter(covered).map((x) => endedLine(x, 'replaced'))],
  };
}
/** «تم اليوم»: the plan becomes what is in the mouth, with its date; it is the same record. */
export function doneToday(m: Mouth, l: Line, by: string, date = TODAY): Mouth | string {
  const { referred, ...known } = l.fact ?? { by, date, now: true };
  const fact: Fact = {
    ...known,
    by,
    date: TODAY,
    now: true,
    done: date,
    ...(referred ? { other: true } : {}),
  };
  if (l.base.startsWith('x')) {
    const id = Number(l.base.slice(1));
    return {
      ...m,
      extras: m.extras.map((x) => (x.id === id ? { ...x, layer: 'existing' } : x)),
      facts: { ...m.facts, [l.base]: [{ ...fact, id }] },
    };
  }
  if (l.base.startsWith('b')) {
    const old = m.chart.bridges.find((b) => bridgeKey(b.id) === l.base);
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
  const over = left?.surfaces.filter((s) => l.surfaces.includes(s)) ?? [];
  if (left && (over.length > 0 || left.surfaces.length === 0))
    next = off(next, l.n, { ...left, surfaces: over });
  return renew(m, withChart(m, next, fact), l, `${String(l.n)}:existing-${item}`, fact);
}
export function doneWide(m: Mouth, id: number, by: string): Mouth {
  return {
    ...m,
    wide: m.wide.map((w) => (w.id === id ? { ...w, layer: 'existing' } : w)),
    facts: { ...m.facts, [wideKey(id)]: [{ id, by, date: TODAY, now: true, done: TODAY }] },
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
  const over: Ended[] = why
    ? [
        {
          ...endedLine(l, 'wrong', why),
          by,
          date: TODAY,
          was: { by: l.fact?.by ?? '', date: l.fact?.date ?? TODAY },
        },
      ]
    : [];
  const ended = [...m.ended, ...over];
  if (l.base.startsWith('x'))
    return { ...m, ended, extras: m.extras.filter((x) => extraKey(x.id) !== l.base) };
  const chart = l.base.startsWith('b')
    ? removeBridge(m.chart, Number(l.base.slice(1)))
    : off(m.chart, l.n, { layer: l.layer, item: l.item as SurfaceItem, surfaces: [...l.surfaces] });
  if (chart === m.chart) return m;
  return { ...withChart(m, chart, { by, date: TODAY, now: true }, true), ended };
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
export const surfacesWords = (n: number, on: readonly Surface[]) =>
  SURFACES.filter((s) => on.includes(s))
    .map((s) => surfaceName(n, s))
    .join('، ');

/** What the visit that is open has added, in numbers, for the question before it is signed. */
export function added(from: Mouth, m: Mouth) {
  const today = Object.values(m.facts)
    .flat()
    .filter((f) => f.now);
  const count = <T>(now: Readonly<Record<number, T>>, old: Readonly<Record<number, T>>) =>
    Object.keys(now).filter((n) => now[Number(n)] !== old[Number(n)]).length;
  return {
    today,
    wrong: m.ended.filter((e) => e.kind === 'wrong' && !from.ended.includes(e)).length,
    words: count(m.notes, from.notes) + count(m.diagnoses, from.diagnoses),
  };
}
