// What a mouth's records look like on its teeth: paint and shapes, as codes. The solid and the flat
// drawing, the paper and the patient's copy are all given the same marks.
import type { ToothValues } from './events.ts';
import type { Item } from './items.ts';
import { isMilk, isUpper, type Surface, type Teeth, teethIn } from './teeth.ts';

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

/** No tooth in the mouth, and nothing that fills its place. */
export const openGap = (m: Marks) => m.gone !== null && m.bridge !== 'existing';

/** A front tooth has a biting edge and no chewing side. */
export const isFront = (n: number) => n % 10 <= 3;
/** Drawn 1 to 5, and the milk molars stand where the premolars come. */
export const isMolar = (n: number) => n % 10 >= (isMilk(n) ? 4 : 6);

const SIDE = {
  M: () => 'mesial',
  D: () => 'distal',
  O: (n) => (isFront(n) ? 'incisal' : 'occlusal'),
  B: (n) => (isFront(n) ? 'labial' : 'buccal'),
  L: (n) => (isUpper(n) ? 'palatal' : 'lingual'),
  V: () => 'cervical',
} as const satisfies Record<Surface, (n: number) => string>;
/** What a dentist calls the surface on this tooth: the end of its key in the texts. */
export const sideOf = (n: number, s: Surface) => SIDE[s](n);
