// What a mouth's records look like on its teeth: paint, shapes and the small signs. Both drawings,
// the legend and the enlarged tooth are given the same marks.
import {
  type Item,
  isMilk,
  type Surface,
  type Teeth,
  type ToothValues,
  teethIn,
} from '@shifa/dental-chart';

/** The part of a chart's record a drawing needs; `ToothHeld` fits. */
export interface Recorded {
  readonly tooth: number | null;
  readonly beside: boolean;
  readonly ended: unknown;
  readonly values: Pick<ToothValues, 'item' | 'status' | 'surfaces' | 'role'>;
}

export interface Marks {
  readonly fill: readonly Surface[];
  readonly caries: readonly Surface[];
  readonly planFill: readonly Surface[];
  readonly crown: boolean;
  readonly crownPlan: boolean;
  readonly canal: boolean;
  readonly canalPlan: boolean;
  readonly implant: boolean;
  readonly implantPlan: boolean;
  /** It hangs in a bridge. */
  readonly pontic: boolean;
  readonly bridge: 'existing' | 'planned' | null;
  /** No tooth stands here, and why. */
  readonly gone: 'missing' | 'extracted' | null;
  /** To be extracted. */
  readonly out: boolean;
}
export type MouthMarks = Readonly<Record<number, Marks>>;

/** What is said by a small sign beside the tooth's number. */
export const SIGNS = [
  'fracture',
  'root_remnant',
  'periapical_lesion',
  'mobility',
  'impacted',
  'partly_erupted',
  'watch',
  'steel_crown',
  'veneer',
  'post_core',
  'pulpotomy',
  'sealant',
  'fluoride_varnish',
  'space_maintainer',
] as const satisfies readonly Item[];
export type SignItem = (typeof SIGNS)[number];
export interface Sign {
  readonly sign: SignItem | 'note';
  readonly planned: boolean;
}
export type MouthSigns = Readonly<Record<number, readonly Sign[]>>;
export const hasSign = (item: Item): item is SignItem => (SIGNS as readonly Item[]).includes(item);

export const NO_MARKS: Marks = {
  fill: [],
  caries: [],
  planFill: [],
  crown: false,
  crownPlan: false,
  canal: false,
  canalPlan: false,
  implant: false,
  implantPlan: false,
  pontic: false,
  bridge: null,
  gone: null,
  out: false,
};

/** What stands on the tooth `n` itself: an extra tooth beside it is not drawn. */
export const recordsOn = <R extends Recorded>(records: readonly R[], n: number): R[] =>
  records.filter((r) => r.tooth === n && !r.beside && r.ended === null);

const add = (all: readonly Surface[], more: readonly Surface[]) => [...new Set([...all, ...more])];

type Values = Recorded['values'];
/** What each item adds to a tooth; the rest have a sign, or are drawn on no tooth. */
const PAINTS: Partial<Record<Item, (m: Marks, v: Values, planned: boolean) => Partial<Marks>>> = {
  caries: (m, v) => ({ caries: add(m.caries, v.surfaces) }),
  filling: (m, v, planned) =>
    planned ? { planFill: add(m.planFill, v.surfaces) } : { fill: add(m.fill, v.surfaces) },
  // A veneer covers the cheek side.
  veneer: (m, _, planned) =>
    planned ? { planFill: add(m.planFill, ['B']) } : { fill: add(m.fill, ['B']) },
  crown: (_m, _, planned) => (planned ? { crownPlan: true } : { crown: true }),
  steel_crown: (_m, _, planned) => (planned ? { crownPlan: true } : { crown: true }),
  root_canal: (_m, _, planned) => (planned ? { canalPlan: true } : { canal: true }),
  implant: (_m, _, planned) => (planned ? { implantPlan: true } : { implant: true }),
  bridge: (m, { role }, planned) => ({
    ...(planned ? { crownPlan: true } : { crown: true }),
    pontic: m.pontic || role === 'pontic' || role === 'cantilever',
    bridge: planned ? (m.bridge ?? 'planned') : 'existing',
  }),
  missing: () => ({ gone: 'missing' }),
  extracted: (m, _, planned) => (planned ? { out: true } : { gone: m.gone ?? 'extracted' }),
};
const paint = (m: Marks, v: Values): Marks => ({
  ...m,
  ...PAINTS[v.item]?.(m, v, v.status === 'planned'),
});

/** An implant stands where the tooth was. */
const settle = (m: Marks): Marks => (m.implant ? { ...m, gone: null } : m);

/** The marks of every tooth that stands; the caller leaves out what is not to be shown. */
export const marksOf = (teeth: Teeth, records: readonly Recorded[]): MouthMarks =>
  Object.fromEntries(
    teethIn(teeth).map((n) => [
      n,
      settle(recordsOn(records, n).reduce((m, { values }) => paint(m, values), NO_MARKS)),
    ]),
  );

/** The signs of every tooth that has one; `noted`: the teeth with a note. */
export function signsOf(
  teeth: Teeth,
  records: readonly Recorded[],
  noted: readonly number[] = [],
): MouthSigns {
  const out: Record<number, readonly Sign[]> = {};
  for (const n of teethIn(teeth)) {
    const own = new Map<string, Sign>();
    for (const { values } of recordsOn(records, n)) {
      if (!hasSign(values.item)) continue;
      const planned = values.status === 'planned';
      own.set(`${values.item}-${String(planned)}`, { sign: values.item, planned });
    }
    if (noted.includes(n)) own.set('note', { sign: 'note', planned: false });
    if (own.size > 0) out[n] = [...own.values()];
  }
  return out;
}

/** No tooth in the mouth, and nothing that fills its place. */
export const openGap = (m: Marks) => m.gone !== null && m.bridge !== 'existing';

/** What a mark is, for the dots beside the teeth and the legend. */
export const TONES = [
  'caries',
  'fill',
  'crown',
  'canal',
  'implant',
  'extracted',
  'missing',
  'planned',
  'out',
] as const;
export type Tone = (typeof TONES)[number];

const TONE_OF: Partial<Record<Item, Tone>> = {
  caries: 'caries',
  filling: 'fill',
  crown: 'crown',
  bridge: 'crown',
  root_canal: 'canal',
  implant: 'implant',
  extracted: 'extracted',
  missing: 'missing',
};
/** The tone of one record, for its line on the card; null: it has a sign of its own, or none. */
export function toneOf({ item, status }: Pick<ToothValues, 'item' | 'status'>): Tone | null {
  const tone = TONE_OF[item] ?? null;
  if (tone === null || status !== 'planned') return tone;
  return item === 'extracted' ? 'out' : 'planned';
}

/** The tones and signs that are on this mouth now, in the legend's order. */
export function shownOn(
  marks: MouthMarks,
  signs: MouthSigns,
): { tones: Tone[]; signs: Sign['sign'][] } {
  const all = Object.values(marks);
  const there: Readonly<Record<Tone, boolean>> = {
    caries: all.some((m) => m.caries.length > 0),
    fill: all.some((m) => m.fill.length > 0),
    crown: all.some((m) => m.crown),
    canal: all.some((m) => m.canal),
    implant: all.some((m) => m.implant),
    extracted: all.some((m) => m.gone === 'extracted'),
    missing: all.some((m) => m.gone === 'missing'),
    planned: all.some((m) => m.planFill.length > 0 || m.crownPlan || m.canalPlan || m.implantPlan),
    out: all.some((m) => m.out),
  };
  const own = new Set(Object.values(signs).flatMap((s) => s.map((x) => x.sign)));
  return {
    tones: TONES.filter((t) => there[t]),
    signs: [...SIGNS, 'note' as const].filter((s) => own.has(s)),
  };
}

/** What stands on a side is said beside the tooth on the solid mouth; an implant and an empty place
 * in its middle. */
export function dotOf(m: Marks, s: Surface): Tone | 'implantPlan' | null {
  if (s === 'O') {
    // A bridge or a crown that is only planned does not fill the gap yet.
    if (m.implantPlan && (m.bridge === 'planned' || m.crownPlan)) return 'implantPlan';
    if (m.implant) return 'implant';
    return openGap(m) ? m.gone : null;
  }
  if (m.gone) return null;
  if (m.caries.includes(s)) return 'caries';
  if (m.planFill.includes(s)) return 'planned';
  return (s === 'B' || s === 'L' || s === 'V') && m.fill.includes(s) ? 'fill' : null;
}

/** A front tooth has a biting edge and no chewing side. */
export const isFront = (n: number) => n % 10 <= 3;
/** Drawn 1 to 5, and the milk molars stand where the premolars come. */
export const isMolar = (n: number) => n % 10 >= (isMilk(n) ? 4 : 6);
