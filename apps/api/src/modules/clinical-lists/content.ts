// The content of the platform's clinical lists (spec A-07 criterion 60; slice A-07-04;
// spec A-08 criteria 2, 57, 58; slice A-08-02): every version defined in @shifa/clinical-templates, shown to the super admin as one item shape.
import {
  type AllergenVersion,
  type ConsentTextList,
  type DentalDiagnosisList,
  type DiagnosisList,
  type DrugItem,
  type DrugList,
  type PhraseVersion,
  PUBLISHED_ALLERGENS,
  PUBLISHED_CONSENT_TEXTS,
  PUBLISHED_DENTAL_DIAGNOSES,
  PUBLISHED_DIAGNOSES,
  PUBLISHED_DRUGS,
  PUBLISHED_PHRASES,
  PUBLISHED_REPORT_WORDING,
  PUBLISHED_RX_TEMPLATES,
  PUBLISHED_VITAL_RANGES,
  RANGED_VITALS,
  type ReportWordingList,
  type RxTemplateList,
  VITAL_BANDS,
  type VitalRangeSet,
} from '@shifa/clinical-templates';
import type { ClinicalListItem, ClinicalListKey, ClinicalListSource } from '@shifa/contracts';

/** The versions of each list, oldest first. */
export interface ClinicalContent {
  readonly diagnoses: readonly DiagnosisList[];
  readonly vitalRanges: readonly VitalRangeSet[];
  readonly allergens: readonly AllergenVersion[];
  readonly phrases: readonly PhraseVersion[];
  readonly drugs: readonly DrugList[];
  readonly rxTemplates: readonly RxTemplateList[];
  readonly reportWording: readonly ReportWordingList[];
  readonly dentalDiagnoses: readonly DentalDiagnosisList[];
  readonly consentTexts: readonly ConsentTextList[];
}

/** What production publishes (tests add versions). */
export const PUBLISHED_CONTENT: ClinicalContent = {
  diagnoses: PUBLISHED_DIAGNOSES,
  vitalRanges: PUBLISHED_VITAL_RANGES,
  allergens: PUBLISHED_ALLERGENS,
  phrases: PUBLISHED_PHRASES,
  drugs: PUBLISHED_DRUGS,
  rxTemplates: PUBLISHED_RX_TEMPLATES,
  reportWording: PUBLISHED_REPORT_WORDING,
  dentalDiagnoses: PUBLISHED_DENTAL_DIAGNOSES,
  consentTexts: PUBLISHED_CONSENT_TEXTS,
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

/** A phrase's code names its section (`plan:rest`); its text is its Arabic name. */
const phrases = ({ version, items }: PhraseVersion): ListVersion => ({
  version,
  source: 'shifa_names',
  codeSystem: null,
  items: items.map(({ id, text }) => ({ ...EMPTY, code: id, nameAr: text })),
});

const drugs = ({ version, groups, items }: DrugList): ListVersion => {
  const names = new Map(groups.map((g) => [g.key, g.nameAr]));
  return {
    version,
    source: 'shifa_names',
    codeSystem: null,
    items: items.map((item) => ({
      ...EMPTY,
      code: item.id,
      nameAr: item.nameAr,
      nameEn: item.nameLatin,
      drug: {
        strength: item.strength,
        form: item.form,
        route: item.route,
        group: item.group,
        groupNameAr: names.get(item.group) ?? item.group,
        tradeNames: [...item.tradeNames],
        special: item.special,
      },
    })),
  };
};

/** The newest item of any version with this id: an id keeps its meaning over all of them. */
export function drugById(lists: readonly DrugList[], id: string): DrugItem | undefined {
  for (const list of lists.toReversed()) {
    const item = list.items.find((d) => d.id === id);
    if (item) return item;
  }
  return undefined;
}

const rxTemplates =
  (lists: readonly DrugList[]) =>
  ({ version, items }: RxTemplateList): ListVersion => ({
    version,
    source: 'shifa_names',
    codeSystem: null,
    items: items.map(({ id, nameAr, lines }) => ({
      ...EMPTY,
      code: id,
      nameAr,
      lines: lines.map(({ drugId, dose, note }) => {
        const drug = drugById(lists, drugId);
        if (!drug) throw new Error('a prescription template names a drug of no version');
        return {
          drugId,
          drugName: `${drug.nameLatin} ${drug.strength}`,
          form: drug.form,
          dose,
          note,
        };
      }),
    })),
  });

/** A sentence's code names its report and part (`referral:closing:thanks`). */
const reportWording = ({ version, items }: ReportWordingList): ListVersion => ({
  version,
  source: 'shifa_names',
  codeSystem: null,
  items: items.map(({ id, text }) => ({ ...EMPTY, code: id, nameAr: text })),
});

const dentalDiagnoses = ({ version, items }: DentalDiagnosisList): ListVersion => ({
  version,
  source: 'shifa_names',
  codeSystem: null,
  items: items.map(({ id, kind, nameAr, nameEn }) => ({
    ...EMPTY,
    code: id,
    nameAr,
    nameEn,
    diagnosisKind: kind,
  })),
});

const consentTexts = ({ version, items }: ConsentTextList): ListVersion => ({
  version,
  source: 'shifa_names',
  codeSystem: null,
  items: items.map(({ kind, title, parts, statement }) => ({
    ...EMPTY,
    code: kind,
    nameAr: title,
    consent: { parts: { ...parts }, statement },
  })),
});

/** The versions of `key`, oldest first. */
export function versionsOf(content: ClinicalContent, key: ClinicalListKey): ListVersion[] {
  switch (key) {
    case 'diagnoses':
      return content.diagnoses.map(diagnoses);
    case 'vital_ranges':
      return content.vitalRanges.map(vitalRanges);
    case 'allergens':
      return content.allergens.map(allergens);
    case 'phrases':
      return content.phrases.map(phrases);
    case 'drugs':
      return content.drugs.map(drugs);
    case 'rx_templates':
      return content.rxTemplates.map(rxTemplates(content.drugs));
    case 'report_wording':
      return content.reportWording.map(reportWording);
    case 'dental_diagnoses':
      return content.dentalDiagnoses.map(dentalDiagnoses);
    case 'consent_texts':
      return content.consentTexts.map(consentTexts);
  }
}
