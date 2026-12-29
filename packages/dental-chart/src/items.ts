// What a dentist records (spec B-01a criteria 10, 11, 16): each item, where it is recorded, whether
// it can be planned, and what more is said of it. Codes only: the words are i18n's.

export const ITEMS = [
  'caries',
  'fracture',
  'root_remnant',
  'periapical_lesion',
  'mobility',
  'impacted',
  'partly_erupted',
  'watch',
  'missing',
  'extracted',
  'filling',
  'crown',
  'steel_crown',
  'veneer',
  'root_canal',
  'post_core',
  'implant',
  'bridge',
  'denture',
  'pulpotomy',
  'sealant',
  'fluoride_varnish',
  'space_maintainer',
  'scaling',
] as const;
export type Item = (typeof ITEMS)[number];

/**
 * `finding`: seen, nobody did it. `existing`: a treatment found in the mouth, not asked who made it;
 * `here_before`, `elsewhere`: asked. `done_here`: done now, with its day.
 */
export const STATUSES = [
  'finding',
  'planned',
  'done_here',
  'existing',
  'here_before',
  'elsewhere',
] as const;
export type Status = (typeof STATUSES)[number];

export const DETAILS = [
  'shallow',
  'medium',
  'deep',
  'composite',
  'amalgam',
  'glass_ionomer',
  'temporary',
  'zirconia',
  'porcelain_metal',
  'emax',
  'metal',
  'porcelain',
  'in_crown',
  'in_root',
  'in_both',
  'grade_1',
  'grade_2',
  'grade_3',
  'in_bone',
  'in_gum',
  'fibre',
  'cast_metal',
  'full',
  'partial',
] as const;
export type Detail = (typeof DETAILS)[number];

interface ItemRule {
  /** What it is recorded on. */
  readonly on: 'surfaces' | 'tooth' | 'bridge' | 'area';
  /** Seen in the mouth, so never planned nor done. */
  readonly found?: true;
  readonly details?: readonly Detail[];
  /** Said with the record, not after it. */
  readonly detailNeeded?: true;
}
export const ITEM_RULES: Readonly<Record<Item, ItemRule>> = {
  caries: { on: 'surfaces', found: true, details: ['shallow', 'medium', 'deep'] },
  fracture: { on: 'tooth', found: true, details: ['in_crown', 'in_root', 'in_both'] },
  root_remnant: { on: 'tooth', found: true },
  periapical_lesion: { on: 'tooth', found: true },
  mobility: { on: 'tooth', found: true, details: ['grade_1', 'grade_2', 'grade_3'] },
  impacted: { on: 'tooth', found: true, details: ['in_bone', 'in_gum'] },
  partly_erupted: { on: 'tooth', found: true },
  watch: { on: 'tooth', found: true },
  missing: { on: 'tooth', found: true },
  extracted: { on: 'tooth' },
  filling: { on: 'surfaces', details: ['composite', 'amalgam', 'glass_ionomer', 'temporary'] },
  crown: {
    on: 'tooth',
    details: ['zirconia', 'porcelain_metal', 'emax', 'metal', 'temporary'],
  },
  steel_crown: { on: 'tooth' },
  veneer: { on: 'tooth', details: ['porcelain', 'composite'] },
  root_canal: { on: 'tooth' },
  post_core: { on: 'tooth', details: ['fibre', 'cast_metal'] },
  implant: { on: 'tooth' },
  bridge: { on: 'bridge', details: ['zirconia', 'porcelain_metal', 'metal', 'temporary'] },
  denture: { on: 'area', details: ['full', 'partial'], detailNeeded: true },
  pulpotomy: { on: 'tooth' },
  sealant: { on: 'tooth' },
  fluoride_varnish: { on: 'tooth' },
  space_maintainer: { on: 'tooth' },
  scaling: { on: 'area' },
};
export const isFound = (item: Item) => ITEM_RULES[item].found === true;

/** Why a tooth is to be extracted (criterion 16, OD-333); or typed. */
export const EXTRACTION_REASONS = [
  'unrestorable_caries',
  'unrestorable_fracture',
  'gum_mobility',
  'impaction',
  'orthodontic_request',
  'milk_tooth_due',
] as const;
export type ExtractionReason = (typeof EXTRACTION_REASONS)[number];

export const DIAGNOSIS_KINDS = ['pulp', 'apical', 'caries', 'gum'] as const;
export type DiagnosisKind = (typeof DIAGNOSIS_KINDS)[number];

/** The favourites bar before a dentist makes their own (criteria 18, 22). */
export const FAVOURITES_MAX = 9;
export const FAVOURITES: readonly Item[] = [
  'caries',
  'filling',
  'root_canal',
  'crown',
  'bridge',
  'implant',
  'extracted',
  'missing',
];
export const CHILD_FAVOURITES: readonly Item[] = [
  'caries',
  'filling',
  'pulpotomy',
  'steel_crown',
  'extracted',
  'missing',
  'space_maintainer',
  'fluoride_varnish',
];
/** What the bar can hold: what is recorded on teeth. No implant nor bridge on a milk tooth. */
export const isFavourite = (item: Item, child: boolean) =>
  ITEM_RULES[item].on !== 'area' && !(child && (item === 'implant' || item === 'bridge'));
