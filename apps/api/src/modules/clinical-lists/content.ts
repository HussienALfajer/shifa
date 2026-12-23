// The content of the platform's clinical lists (spec A-07 criterion 60; slice A-07-04): every
// version defined in @shifa/clinical-templates, shown to the super admin as one item shape. The
// list of A-07-06 (phrases) registers its versions here.
import {
  type AllergenVersion,
  type DiagnosisList,
  PUBLISHED_ALLERGENS,
  PUBLISHED_DIAGNOSES,
  PUBLISHED_VITAL_RANGES,
  RANGED_VITALS,
  VITAL_BANDS,
  type VitalRangeSet,
} from '@shifa/clinical-templates';
import type { ClinicalListItem, ClinicalListKey, ClinicalListSource } from '@shifa/contracts';

/** The versions of each list, oldest first. */
export interface ClinicalContent {
  readonly diagnoses: readonly DiagnosisList[];
  readonly vitalRanges: readonly VitalRangeSet[];
  readonly allergens: readonly AllergenVersion[];
}

/** What production publishes (tests add versions). */
export const PUBLISHED_CONTENT: ClinicalContent = {
  diagnoses: PUBLISHED_DIAGNOSES,
  vitalRanges: PUBLISHED_VITAL_RANGES,
  allergens: PUBLISHED_ALLERGENS,
};

/** Injection token of the lists' content. */
export const CLINICAL_CONTENT = Symbol('CLINICAL_CONTENT');

export interface ListVersion {
  readonly version: string;
  readonly source: ClinicalListSource;
  readonly codeSystem: string | null;
  readonly items: readonly ClinicalListItem[];
}

const EMPTY = { nameAr: null, nameEn: null, lateral: null, low: null, high: null } as const;

const diagnoses = (list: DiagnosisList): ListVersion => ({
  version: list.version,
  source: 'shifa_names',
  codeSystem: `${list.codeSystem} ${list.codeVersion}`,
  items: list.items.map((item) => ({ ...EMPTY, ...item })),
});

const vitalRanges = ({ version, ranges }: VitalRangeSet): ListVersion => ({
  version,
  source: 'common_references',
  codeSystem: null,
  items: RANGED_VITALS.flatMap((vital) =>
    VITAL_BANDS.flatMap((band) => {
      const range = ranges[band][vital];
      return range
        ? [{ ...EMPTY, code: `${vital}:${band}`, low: range.low, high: range.high }]
        : [];
    }),
  ),
});

const allergens = ({ version, items }: AllergenVersion): ListVersion => ({
  version,
  source: 'shifa_names',
  codeSystem: null,
  items: items.map(({ id, nameAr, nameEn }) => ({ ...EMPTY, code: id, nameAr, nameEn })),
});

/** The versions of `key`, oldest first; none for a list not published yet. */
export function versionsOf(content: ClinicalContent, key: ClinicalListKey): ListVersion[] {
  if (key === 'diagnoses') return content.diagnoses.map(diagnoses);
  if (key === 'vital_ranges') return content.vitalRanges.map(vitalRanges);
  if (key === 'allergens') return content.allergens.map(allergens);
  return [];
}
