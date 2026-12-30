// Everything a dentist records in the visit (spec B-01a criterion 10), beside the eight items of S8:
// which layer it belongs to, what more is asked about it, and the sign it leaves on the mouth.
import type { Surface } from '../art/tooth.ts';
import type { Layer } from '../dental/model.ts';
import { ITEM_NAME } from '../words.ts';

export const EXTRAS = [
  'fracture',
  'remnant',
  'apical',
  'mobility',
  'impacted',
  'partly',
  'watch',
  'steel',
  'veneer',
  'post',
  'pulpotomy',
  'sealant',
  'varnish',
  'keeper',
] as const;
export type ExtraItem = (typeof EXTRAS)[number];
export type CoreItem =
  | 'caries'
  | 'filling'
  | 'rootCanal'
  | 'crown'
  | 'implant'
  | 'extracted'
  | 'missing';
export type AnyItem = ExtraItem | CoreItem | 'bridge';

export const NAME: Readonly<Record<AnyItem, string>> = {
  ...ITEM_NAME,
  missing: 'غير موجود',
  bridge: 'جسر',
  fracture: 'كسر',
  remnant: 'بقايا جذر',
  apical: 'آفة حول الذروة',
  mobility: 'حركة السن',
  impacted: 'منطمر',
  partly: 'بازغ جزئيًا',
  watch: 'للمراقبة',
  steel: 'تاج معدني جاهز',
  veneer: 'قشرة',
  post: 'وتد وقلب',
  pulpotomy: 'بتر اللب',
  sealant: 'مادة سادّة',
  varnish: 'فلورايد',
  keeper: 'حافظ مسافة',
};
export const nameOf = (item: AnyItem, layer: Layer) =>
  layer === 'planned' && item === 'extracted' ? 'قلع' : NAME[item];

/** Found in a mouth and never planned. */
export const FOUND: ReadonlySet<AnyItem> = new Set<AnyItem>([
  'caries',
  'missing',
  'fracture',
  'remnant',
  'apical',
  'mobility',
  'impacted',
  'partly',
  'watch',
]);
/** It is a state of the tooth, not a treatment somebody did. */
export const isFinding = (item: AnyItem) => FOUND.has(item);
export const isExtra = (item: AnyItem): item is ExtraItem =>
  (EXTRAS as readonly string[]).includes(item);

/** What more can be said, in one press; nothing of it is asked before the record is made. */
export const DETAIL: Partial<Record<AnyItem, { ask: string; answers: readonly string[] }>> = {
  caries: { ask: 'العمق', answers: ['سطحي', 'متوسط', 'عميق'] },
  filling: { ask: 'المادة', answers: ['كومبوزيت', 'أملغم', 'زجاجية (GIC)', 'مؤقتة'] },
  crown: { ask: 'المادة', answers: ['زيركون', 'خزف على معدن', 'إيماكس', 'معدن', 'مؤقت'] },
  bridge: { ask: 'المادة', answers: ['زيركون', 'خزف على معدن', 'معدن', 'مؤقت'] },
  veneer: { ask: 'المادة', answers: ['خزف', 'كومبوزيت'] },
  fracture: { ask: 'أين', answers: ['في التاج', 'في الجذر', 'في الاثنين'] },
  mobility: { ask: 'الدرجة', answers: ['1', '2', '3'] },
  impacted: { ask: 'بماذا', answers: ['بالعظم', 'باللثة'] },
  post: { ask: 'النوع', answers: ['ألياف', 'معدن مصبوب'] },
};
export const REASONS = [
  'نخر لا يمكن ترميمه',
  'كسر لا يمكن ترميمه',
  'السن متحرك بسبب اللثة',
  'انطمار',
  'بطلب من طبيب التقويم',
  'سن لبني حان سقوطه',
] as const;
export const DIAGNOSES = [
  'التهاب لب ردود',
  'التهاب لب غير ردود',
  'تموّت اللب',
  'التهاب حول الذروة',
  'خراج حول الذروة',
  'انحسار لثة',
] as const;

export interface Group {
  id: 'mine' | 'found' | 'repair' | 'child';
  name: string;
}
export const GROUPS: readonly Group[] = [
  { id: 'mine', name: 'مفضلتي' },
  { id: 'found', name: 'المشاهدات' },
  { id: 'repair', name: 'ترميم وتعويض' },
  { id: 'child', name: 'أطفال ووقاية' },
];
const REPAIR: readonly AnyItem[] = [
  'filling',
  'rootCanal',
  'post',
  'crown',
  'veneer',
  'bridge',
  'implant',
  'extracted',
];
const CHILD: readonly AnyItem[] = ['sealant', 'varnish', 'pulpotomy', 'steel', 'keeper'];
const SEEN: readonly AnyItem[] = [
  'caries',
  'fracture',
  'apical',
  'mobility',
  'remnant',
  'impacted',
  'partly',
  'watch',
  'extracted',
  'missing',
];
export const FAVOURITES: readonly AnyItem[] = [
  'caries',
  'filling',
  'rootCanal',
  'crown',
  'bridge',
  'implant',
  'extracted',
  'missing',
];
/** What a dentist needs on a milk tooth comes first there: no implant, no bridge. */
export const CHILD_FAVOURITES: readonly AnyItem[] = [
  'caries',
  'filling',
  'pulpotomy',
  'steel',
  'extracted',
  'missing',
  'keeper',
  'varnish',
];
/** What stands under a group. In the plan only what can be done is offered; nothing is greyed out. */
export function itemsOf(group: Group['id'], layer: Layer, mine: readonly AnyItem[]): AnyItem[] {
  const all = { mine, found: SEEN, repair: REPAIR, child: CHILD }[group];
  return all.filter((i) => layer === 'existing' || !FOUND.has(i));
}
export const groupsOf = (layer: Layer) =>
  GROUPS.filter((g) => layer === 'existing' || g.id !== 'found');

/** Recorded on surfaces; the rest is on the tooth as a whole. */
export const onSurfaces = (item: AnyItem) => item === 'caries' || item === 'filling';
/** Where an extra is painted besides its sign. */
export const FACE: Partial<Record<ExtraItem, readonly Surface[]>> = { veneer: ['B'] };

/** The signs: one line drawing each, on a 16 by 16 sheet. */
export const SIGN: Readonly<Record<ExtraItem | 'note' | 'begun', string>> = {
  // A canal treatment begun and not finished: half full.
  begun: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM8 2.5v11M8 5.2h4M8 8h5.4M8 10.8h4',
  fracture: 'M9.5 2 5.5 7.5h4.5L6.5 14',
  remnant: 'M4 5h8M5 5l1.5 8M11 5l-1.5 8',
  apical: 'M8 2v5M8 13.2a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z',
  mobility: 'M2.5 8h11M5 5 2.5 8 5 11M11 5l2.5 3L11 11',
  impacted: 'M3 4h10M8 6.5v6M5.5 10 8 12.5l2.5-2.5',
  partly: 'M2.5 10.5h11M5 10.5V7a3 3 0 0 1 6 0v3.5',
  watch: 'M2 8s2.3-4 6-4 6 4 6 4-2.3 4-6 4-6-4-6-4ZM8 9.3a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6Z',
  steel: 'M3.5 11.5v-7L6 7l2-3.5L10 7l2.5-2.5v7Z',
  veneer: 'M5 3c4 1.5 4 8.5 0 10M8.5 3c4 1.5 4 8.5 0 10',
  post: 'M8 3v10M5 3h6M6.5 6.5h3M6.5 9.5h3',
  pulpotomy: 'M4.5 4h7v3.5h-7ZM6 7.5v5M10 7.5v5',
  sealant: 'M3 6c2.5 0 2.5 4 5 4s2.5-4 5-4',
  varnish: 'M8 2.5c2.5 3 4 4.8 4 6.8a4 4 0 0 1-8 0c0-2 1.5-3.8 4-6.8Z',
  keeper: 'M3 12V5h10v7',
  note: 'M4 2.5h8v11H4ZM6 6h4M6 9h4',
};
