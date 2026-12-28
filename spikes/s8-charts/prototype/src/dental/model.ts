// What the dental chart holds and what a press may do to it. Two layers per tooth: what is in the
// mouth and what is planned; planning never erases a finding (DEN-04).
import { isPrimary, isUpper, SURFACES, type Surface } from '../art/tooth.ts';

export type Layer = 'existing' | 'planned';
/** Items on a tooth as a whole. */
export type Whole = 'crown' | 'rootCanal' | 'implant' | 'extracted' | 'missing';
export type SurfaceItem = 'caries' | 'filling';

export interface ToothLayer {
  /** A surface can hold a filling and new caries beside it. */
  surfaces: Partial<Record<Surface, readonly SurfaceItem[]>>;
  whole: readonly Whole[];
}
export interface ToothRecord {
  existing: ToothLayer;
  planned: ToothLayer;
  /** What a press on missing, extracted or implant pushed aside; a second press brings it back. */
  before?: ToothRecord;
}
export type UnitRole = 'abutment' | 'pontic';
export interface Bridge {
  id: number;
  layer: Layer;
  units: readonly { n: number; role: UnitRole }[];
}
export type Dentition = 'permanent' | 'primary' | 'mixed';
export interface Chart {
  dentition: Dentition;
  /** The permanent numbers whose milk tooth is still there, in an adult too. */
  milk: readonly number[];
  /** In a mixed dentition: the second permanent molars are through. */
  sevens?: boolean;
  teeth: Readonly<Record<number, ToothRecord>>;
  bridges: readonly Bridge[];
  nextBridge: number;
}

const NOTHING: ToothLayer = { surfaces: {}, whole: [] };
export const HEALTHY: ToothRecord = { existing: NOTHING, planned: NOTHING };
/** About eight years old: front teeth and first molars have changed. */
const MIXED_MILK = [1, 2, 3, 4].flatMap((q) => [3, 4, 5].map((p) => q * 10 + p));

export const emptyChart = (dentition: Dentition): Chart => ({
  dentition,
  milk: dentition === 'mixed' ? MIXED_MILK : [],
  teeth: {},
  bridges: [],
  nextBridge: 1,
});

export const record = (chart: Chart, n: number): ToothRecord => chart.teeth[n] ?? HEALTHY;
export const has = (layer: ToothLayer, item: Whole) => layer.whole.includes(item);
export const isGone = (t: ToothRecord) =>
  has(t.existing, 'missing') || has(t.existing, 'extracted');

const milkOf = (n: number) => n + 40;
const permanentOf = (n: number) => n - 40;

/** The teeth of an arch from the patient's right to left, as they stand in this mouth. */
export function archTeeth(chart: Chart, upper: boolean): number[] {
  const right = upper ? 1 : 4;
  const left = upper ? 2 : 3;
  const last =
    chart.dentition === 'permanent' ? 8 : chart.dentition === 'mixed' ? (chart.sevens ? 7 : 6) : 5;
  const seat = (q: number, p: number) => {
    const n = q * 10 + p;
    return chart.dentition === 'primary' || chart.milk.includes(n) ? milkOf(n) : n;
  };
  const places = Array.from({ length: last }, (_, i) => i + 1);
  return [...places.toReversed().map((p) => seat(right, p)), ...places.map((p) => seat(left, p))];
}

export const allTeeth = (chart: Chart) => [...archTeeth(chart, true), ...archTeeth(chart, false)];

const bridgeOf = (chart: Chart, n: number) =>
  chart.bridges.filter((b) => b.units.some((u) => u.n === n));
export const bridgesAt = (chart: Chart, n: number) =>
  bridgeOf(chart, n).map((b) => ({
    bridge: b,
    role: b.units.find((u) => u.n === n)?.role ?? 'pontic',
  }));

const without = (teeth: Chart['teeth'], n: number): Chart['teeth'] =>
  Object.fromEntries(Object.entries(teeth).filter(([key]) => key !== String(n)));

function save(chart: Chart, n: number, next: ToothRecord): Chart {
  const same = (l: ToothLayer) => l.whole.length === 0 && Object.keys(l.surfaces).length === 0;
  const rest = without(chart.teeth, n);
  return {
    ...chart,
    teeth: same(next.existing) && same(next.planned) ? rest : { ...rest, [n]: next },
  };
}

/** A planned bridge that stands on this place. */
const holdsPlanned = (chart: Chart, n: number) =>
  bridgesAt(chart, n).some((b) => b.role === 'abutment' && b.bridge.layer === 'planned');

/** What would come back when a record is taken off could not hold the bridge planned on it. */
const losesHold = (chart: Chart, n: number) =>
  holdsPlanned(chart, n) && empty(record(chart, n).before ?? HEALTHY, 'planned');

/** A bridge that needs the tooth, or its gap; a failing abutment may still be planned out. */
function heldBy(chart: Chart, n: number, layer: Layer, off: boolean): string | undefined {
  const t = record(chart, n);
  const implant = has(t.planned, 'implant');
  if (off && layer === 'existing' && losesHold(chart, n)) return 'هنا دعامة جسر، احذف الجسر أولًا';
  const held = bridgesAt(chart, n).some(({ bridge, role }) => {
    // The bridge will stand on an implant, not on the tooth that goes.
    if (role === 'abutment' && implant && bridge.layer === 'planned') return false;
    if (role === 'abutment') return !off && (layer === 'existing' || bridge.layer === 'planned');
    return off && (layer === 'existing' || bridge.layer === 'planned');
  });
  if (!held) return undefined;
  return off ? 'هنا دمية جسر، احذف الجسر أولًا' : 'السن دعامة لجسر، احذف الجسر أولًا';
}

/** Why a press is not possible, in the doctor's words; undefined when it is. */
export function whyNot(
  chart: Chart,
  n: number,
  layer: Layer,
  item: Whole | SurfaceItem,
): string | undefined {
  const t = record(chart, n);
  const gone = isGone(t);
  const implant = has(t.existing, 'implant');
  const taken = has(t.planned, 'extracted');
  const existing = layer === 'existing';
  const inBridge = bridgeOf(chart, n);
  switch (item) {
    case 'caries':
    case 'filling':
    case 'rootCanal':
      if (gone) return 'السن غير موجود في الفم';
      if (implant) return 'مكان السن زرعة';
      return !existing && taken ? 'مخطط لقلع هذا السن' : undefined;
    case 'crown':
      if (existing) return gone ? 'السن غير موجود في الفم' : undefined;
      if (has(t.planned, 'implant')) return undefined;
      if (gone) return 'خطّط لزرعة أو جسر أولًا';
      return taken ? 'مخطط لقلع هذا السن' : undefined;
    case 'implant':
      if (isPrimary(n)) return 'لا زرعة مكان سن لبني';
      if (!existing && implant) return 'فيه زرعة';
      if (!existing && !gone && !taken) return 'سجّل السن «غير موجود» أو «مقلوع»، أو خطّط لقلعه أولًا';
      if (!existing && has(t.planned, 'implant') && holdsPlanned(chart, n))
        return 'الزرعة دعامة لجسر، احذف الجسر أولًا';
      if (existing && implant && losesHold(chart, n)) return 'الزرعة دعامة لجسر، احذف الجسر أولًا';
      if (!has(t[layer], 'implant') && bridgesAt(chart, n).some((b) => b.role === 'pontic'))
        return 'هنا دمية جسر، احذف الجسر أولًا';
      return inBridge.some((b) => b.layer === 'existing') ? 'السن جزء من جسر' : undefined;
    case 'extracted':
    case 'missing':
      if (implant) return 'مكان السن زرعة';
      if (!existing && gone) return 'السن غير موجود في الفم';
      if (existing && item === 'missing' && has(t.existing, 'extracted')) return 'مسجّل مقلوعًا';
      if (existing && item === 'extracted' && has(t.existing, 'missing')) return 'مسجّل «غير موجود»';
      return heldBy(chart, n, layer, has(t[layer], item));
  }
}

export function toggleSurfaces(
  chart: Chart,
  n: number,
  layer: Layer,
  surfaces: readonly Surface[],
  item: SurfaceItem,
): Chart {
  if (whyNot(chart, n, layer, item)) return chart;
  const t = record(chart, n);
  const old = t[layer].surfaces;
  const allOn = surfaces.every((s) => old[s]?.includes(item));
  const next = SURFACES.map((s) => {
    const items = old[s] ?? [];
    if (!surfaces.includes(s)) return [s, items] as const;
    const others = items.filter((i) => i !== item);
    return [s, allOn ? others : [...others, item]] as const;
  });
  const now: ToothLayer['surfaces'] = Object.fromEntries(next.filter(([, i]) => i.length > 0));
  return save(chart, n, { ...t, [layer]: { ...t[layer], surfaces: now } });
}

/** Records on every given surface; one that has it already keeps it, so nothing is lost by a second press. */
export function addSurfaces(
  chart: Chart,
  n: number,
  layer: Layer,
  surfaces: readonly Surface[],
  item: SurfaceItem,
): Chart {
  const old = record(chart, n)[layer].surfaces;
  const open = surfaces.filter((s) => !old[s]?.includes(item));
  return open.length === 0 ? chart : toggleSurfaces(chart, n, layer, open, item);
}

export function toggleWhole(chart: Chart, n: number, layer: Layer, item: Whole): Chart {
  if (whyNot(chart, n, layer, item)) return chart;
  const t = record(chart, n);
  const on = has(t[layer], item);
  if (layer === 'existing' && (item === 'missing' || item === 'extracted' || item === 'implant')) {
    if (on) return save(chart, n, t.before ?? { ...t, existing: NOTHING });
    // What is gone keeps no findings; of the plan, only what replaces it stays.
    const planned = has(t.planned, 'implant');
    const stays = planned && item !== 'implant' ? (['implant'] as const) : [];
    // The crown is still to come when its implant is in.
    const crown = planned && has(t.planned, 'crown') ? (['crown'] as const) : [];
    return save(chart, n, {
      existing: { surfaces: {}, whole: [item] },
      planned: { surfaces: {}, whole: [...stays, ...crown] },
      before: t,
    });
  }
  let whole = on ? t[layer].whole.filter((w) => w !== item) : [...t[layer].whole, item];
  const { surfaces } = t[layer];
  if (layer === 'planned' && item === 'extracted') {
    // An extraction takes the place of what was planned to keep the tooth, and the implant needs it.
    if (on) return save(chart, n, { ...t, planned: t.before?.planned ?? NOTHING });
    return save(chart, n, {
      ...t,
      planned: { surfaces: {}, whole: ['extracted'] },
      before: t,
    });
  }
  if (layer === 'planned' && item === 'implant' && on) whole = whole.filter((w) => w !== 'crown');
  return save(chart, n, { ...t, [layer]: { surfaces, whole } });
}

/** In a bridge the gap or the implant stays, or the bridge would hang over a whole tooth. */
export function clearTooth(chart: Chart, n: number): Chart {
  const t = record(chart, n);
  if (bridgeOf(chart, n).length === 0) return save(chart, n, HEALTHY);
  const keep = (l: ToothLayer): ToothLayer => ({
    surfaces: {},
    whole: l.whole.filter((w) => REPLACES.includes(w)),
  });
  return save(chart, n, { existing: keep(t.existing), planned: keep(t.planned) });
}

/** The chosen teeth as one unbroken span of an arch, or undefined. */
export function spanOf(chart: Chart, chosen: readonly number[]): number[] | undefined {
  const [first] = chosen;
  if (first === undefined) return undefined;
  const arch = archTeeth(chart, isUpper(first));
  const places = chosen.map((n) => arch.indexOf(n)).toSorted((a, b) => a - b);
  const from = places[0] ?? -1;
  const to = places.at(-1) ?? -1;
  if (from < 0 || to - from + 1 !== chosen.length) return undefined;
  return arch.slice(from, to + 1);
}

/** Nothing will stand here to hold a bridge; an implant that is planned holds a planned one. */
function empty(t: ToothRecord, layer: Layer): boolean {
  if (layer === 'existing') return isGone(t);
  return (isGone(t) || has(t.planned, 'extracted')) && !has(t.planned, 'implant');
}

/** What can hold the bridge holds it, and the rest hangs between. */
export const proposeUnits = (
  chart: Chart,
  span: readonly number[],
  layer: Layer = 'planned',
): { n: number; role: UnitRole }[] =>
  span.map((n) => ({ n, role: empty(record(chart, n), layer) ? 'pontic' : 'abutment' }));

export function whyNoBridge(
  chart: Chart,
  layer: Layer,
  units: readonly { n: number; role: UnitRole }[],
): string | undefined {
  if (units.length < 2) return 'اختر سنين متجاورين على الأقل';
  if (units.some((u) => isPrimary(u.n))) return 'لا جسر على أسنان لبنية';
  if (!units.some((u) => u.role === 'pontic')) return 'لا فراغ بين الأسنان المختارة ليعوّضه الجسر';
  if (!units.some((u) => u.role === 'abutment')) return 'الجسر يحتاج دعامة واحدة على الأقل';
  for (const { n, role } of units) {
    const t = record(chart, n);
    const absent = empty(t, layer);
    if (role === 'abutment' && absent)
      return has(t.planned, 'implant')
        ? `زرعة السن ${String(n)} مخطط لها ولم توضع بعد، فلا تحمل جسرًا موجودًا`
        : `السن ${String(n)} لا يصلح دعامة لأنه غير موجود`;
    if (role === 'pontic' && !absent)
      return layer === 'planned' && has(t.planned, 'implant')
        ? `مكان السن ${String(n)} زرعة مخطط لها، فهو دعامة`
        : `السن ${String(n)} موجود. سجّله «غير موجود» أو «مقلوع» قبل أن يكون دمية`;
    if (bridgeOf(chart, n).some((b) => b.layer === layer)) return `السن ${String(n)} في جسر آخر`;
  }
  return undefined;
}

export function addBridge(
  chart: Chart,
  layer: Layer,
  units: readonly { n: number; role: UnitRole }[],
): Chart {
  if (whyNoBridge(chart, layer, units)) return chart;
  return {
    ...chart,
    bridges: [...chart.bridges, { id: chart.nextBridge, layer, units }],
    nextBridge: chart.nextBridge + 1,
  };
}

/** A bridge goes as a whole: no unit is left behind. */
export const removeBridge = (chart: Chart, id: number): Chart => ({
  ...chart,
  bridges: chart.bridges.filter((b) => b.id !== id),
});

/** The kind of teeth is changed by the dentist. Undefined where a tooth with a record would vanish. */
export function withDentition(chart: Chart, dentition: Dentition): Chart | undefined {
  const milk = chart.dentition === 'mixed' && dentition === 'permanent' ? chart.milk : undefined;
  const next = { ...chart, dentition, milk: milk ?? emptyChart(dentition).milk };
  const here = new Set(allTeeth(next).flatMap((n) => [n, sharesPlace(n)]));
  const held = allTeeth(chart).filter((n) => entries(record(chart, n)).length > 0);
  return held.every((n) => here.has(n)) ? next : undefined;
}

/** The milk tooth of a permanent one, or the other way round: they share a place. */
export const sharesPlace = (n: number) => (isPrimary(n) ? permanentOf(n) : milkOf(n));
/** In a mixed dentition: the milk tooth fell, or the permanent one is not through yet. What was
 * recorded on the one that goes stays its history. A tooth in a bridge does not change. */
export function swapMilk(chart: Chart, n: number): Chart {
  const permanent = isPrimary(n) ? permanentOf(n) : n;
  if (chart.dentition === 'primary' || permanent % 10 > 5) return chart;
  if (bridgeOf(chart, n).length > 0) return chart;
  const there = chart.milk.includes(permanent);
  return {
    ...chart,
    milk: there ? chart.milk.filter((m) => m !== permanent) : [...chart.milk, permanent],
  };
}

const REPLACES: readonly Entry['item'][] = ['missing', 'extracted', 'implant'];
/** A plan that is now in the mouth is done, not lost. */
const carriedOut = (e: Entry, now: readonly Entry[]) =>
  e.key === 'planned-extracted' ||
  (e.key === 'planned-implant' && now.some((x) => x.key === 'existing-implant'));
/** What a change did beside the press itself: took records away, or brought them back. */
export function sideEffect(
  from: Chart,
  to: Chart,
  teeth: readonly number[],
): 'lost' | 'restored' | undefined {
  const effects = teeth.map((n) => {
    const [old, now] = [entries(record(from, n)), entries(record(to, n))];
    const lost = old.filter((e) => !now.some((x) => x.key === e.key));
    const added = now.filter((e) => !old.some((x) => x.key === e.key));
    if (added.some((e) => REPLACES.includes(e.item))) {
      return lost.some((e) => !carriedOut(e, now)) ? 'lost' : undefined;
    }
    if (lost.length > 0 && added.length > 0) {
      return lost.every((e) => REPLACES.includes(e.item)) ? 'restored' : 'lost';
    }
    return lost.length > 1 ? 'lost' : undefined;
  });
  return effects.includes('lost') ? 'lost' : effects.find((e) => e !== undefined);
}

/** What a new record on the whole tooth would take away: it is asked first. */
export function pushedAside(chart: Chart, n: number, layer: Layer, item: Whole): Entry[] {
  if (has(record(chart, n)[layer], item)) return [];
  const next = toggleWhole(chart, n, layer, item);
  if (sideEffect(chart, next, [n]) !== 'lost') return [];
  const now = entries(record(next, n));
  return entries(record(chart, n)).filter(
    (e) => !now.some((x) => x.key === e.key) && !carriedOut(e, now),
  );
}

export interface Entry {
  key: string;
  layer: Layer;
  item: SurfaceItem | Whole;
  surfaces: Surface[];
}
/** What is recorded on a tooth, line by line; a filling on three surfaces is one line. */
export function entries(t: ToothRecord): Entry[] {
  return (['existing', 'planned'] as const).flatMap((layer) => {
    const own = t[layer];
    const onSurfaces = (['caries', 'filling'] as const)
      .map((item) => ({ item, surfaces: SURFACES.filter((s) => own.surfaces[s]?.includes(item)) }))
      .filter((e) => e.surfaces.length > 0);
    return [
      ...onSurfaces.map((e) => ({ key: `${layer}-${e.item}`, layer, ...e })),
      ...own.whole.map((item) => ({ key: `${layer}-${item}`, layer, item, surfaces: [] })),
    ];
  });
}
