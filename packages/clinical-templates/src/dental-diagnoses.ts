// The diagnoses of the tooth card (spec B-01a criterion 17; DEN-24, OD-17; slice B-01-03), versions
// in code, oldest first. Those of the pulp and the apex follow the terms endodontists agreed on;
// the names are Shifa's own wording. A diagnosis not listed is typed. An `id` starts with its kind
// and keeps its meaning over every version. A published version is never edited: a change adds one
// after it. Clinics see a version only once the super admin has recorded its clinical review and
// enabled it.

export const DENTAL_DIAGNOSIS_KINDS = ['pulp', 'apical', 'caries', 'gum'] as const;
export type DentalDiagnosisKind = (typeof DENTAL_DIAGNOSIS_KINDS)[number];

export interface DentalDiagnosisItem {
  /** `<kind>:<slug>`. */
  readonly id: string;
  readonly kind: DentalDiagnosisKind;
  readonly nameAr: string;
  readonly nameEn: string;
}

export interface DentalDiagnosisList {
  /** Shown as «2026.1». */
  readonly version: string;
  readonly items: readonly DentalDiagnosisItem[];
}

const kindOf = (
  kind: DentalDiagnosisKind,
  names: Readonly<Record<string, readonly [ar: string, en: string]>>,
): DentalDiagnosisItem[] =>
  Object.entries(names).map(([slug, [nameAr, nameEn]]) => ({
    id: `${kind}:${slug}`,
    kind,
    nameAr,
    nameEn,
  }));

export const DENTAL_DIAGNOSES_2026_1: DentalDiagnosisList = {
  version: '2026.1',
  items: [
    ...kindOf('pulp', {
      'reversible-pulpitis': ['التهاب لب ردود', 'Reversible pulpitis'],
      'symptomatic-irreversible-pulpitis': [
        'التهاب لب غير ردود مع ألم',
        'Symptomatic irreversible pulpitis',
      ],
      'asymptomatic-irreversible-pulpitis': [
        'التهاب لب غير ردود بلا ألم',
        'Asymptomatic irreversible pulpitis',
      ],
      'pulp-necrosis': ['تموّت اللب', 'Pulp necrosis'],
      'previously-treated': ['لب معالج سابقًا', 'Previously treated pulp'],
      'therapy-initiated': ['معالجة لبّية بدأت ولم تكتمل', 'Previously initiated pulp therapy'],
    }),
    ...kindOf('apical', {
      'symptomatic-periodontitis': ['التهاب حول الذروة مع ألم', 'Symptomatic apical periodontitis'],
      'asymptomatic-periodontitis': [
        'التهاب حول الذروة بلا ألم',
        'Asymptomatic apical periodontitis',
      ],
      'acute-abscess': ['خراج حاد حول الذروة', 'Acute apical abscess'],
      'chronic-abscess': ['خراج مزمن حول الذروة', 'Chronic apical abscess'],
      'condensing-osteitis': ['التهاب عظم مكثّف حول الذروة', 'Condensing osteitis'],
    }),
    ...kindOf('caries', {
      enamel: ['نخر في الميناء', 'Enamel caries'],
      dentine: ['نخر في العاج', 'Dentine caries'],
      deep: ['نخر عميق قريب من اللب', 'Deep caries near the pulp'],
      root: ['نخر الجذر', 'Root caries'],
      secondary: ['نخر حول ترميم', 'Secondary caries'],
      arrested: ['نخر متوقف', 'Arrested caries'],
      'early-childhood': ['نخر الطفولة المبكر', 'Early childhood caries'],
    }),
    ...kindOf('gum', {
      gingivitis: ['التهاب لثة', 'Gingivitis'],
      periodontitis: ['التهاب النسج الداعمة', 'Periodontitis'],
      recession: ['انحسار لثة', 'Gingival recession'],
      furcation: ['إصابة مفترق الجذور', 'Furcation involvement'],
      'periodontal-abscess': ['خراج النسج الداعمة', 'Periodontal abscess'],
      enlargement: ['ضخامة لثة', 'Gingival enlargement'],
      pericoronitis: ['التهاب ما حول التاج', 'Pericoronitis'],
    }),
  ],
};

/** The published versions, oldest first. */
export const PUBLISHED_DENTAL_DIAGNOSES: readonly DentalDiagnosisList[] = [DENTAL_DIAGNOSES_2026_1];
