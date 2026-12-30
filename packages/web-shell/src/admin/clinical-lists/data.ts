// The reads of «القوائم السريرية» (slice A-07-15; the screen contract's rows of that name), keyed under
// `['platform', …]` like every admin read, never retried or refetched by themselves; and each list's
// words.
import type { Schemas } from '@shifa/api-client-ts';
import type { ClinicalSetupKey } from '@shifa/i18n';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { rangeName, type SetupText, unitOf } from '../../clinical/setup/text.ts';
import { plain } from '../../clinical/vitals/model.ts';
import { useShell } from '../../providers.tsx';

export type ListKey = Schemas['ClinicalList']['key'];
export type ClinicalList = Schemas['ClinicalList'];
export type ListVersions = Schemas['ClinicalListVersions'];
export type ListVersion = Schemas['ClinicalListVersion'];
export type ListItem = Schemas['ClinicalListItem'];
export type ListDiff = Schemas['ClinicalListDiff'];

const QUIET = {
  staleTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

/** In every clinic now. */
export const inUse = (list: ClinicalList) => list.live !== null && !list.hidden;

export const listsKey = ['platform', 'clinical-lists'] as const;

export function useClinicalLists() {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...listsKey, 'all'],
    queryFn: async (): Promise<ClinicalList[]> => {
      const { data } = await shell.api.GET('/platform/clinical-lists');
      if (!data) throw new Error('GET /platform/clinical-lists failed');
      return data.lists;
    },
    ...QUIET,
  });
}

export function useListVersions(key: ListKey) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...listsKey, 'versions', key],
    queryFn: async (): Promise<ListVersions> => {
      const { data } = await shell.api.GET('/platform/clinical-lists/{key}/versions', {
        params: { path: { key } },
      });
      if (!data) throw new Error('GET /platform/clinical-lists/:key/versions failed');
      return data;
    },
    ...QUIET,
  });
}

/** A version's items by page of fifty; a published version never changes. */
export function useListItems(key: ListKey, version: string) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...listsKey, 'items', key, version],
    queryFn: async ({ pageParam }): Promise<Schemas['ClinicalListItems']> => {
      const { data } = await shell.api.GET(
        '/platform/clinical-lists/{key}/versions/{version}/items',
        { params: { path: { key, version }, query: { page: pageParam } } },
      );
      if (!data) throw new Error('GET …/items failed');
      return data;
    },
    initialPageParam: 1,
    getNextPageParam: (page) => page.next,
    ...QUIET,
  });
}

export interface ItemSearch {
  query: string;
  group: string | null;
  special: boolean;
}

/** The items that match (A-08-08; improvement 19); without a word, all of them. */
export function useListSearch(
  key: ListKey,
  version: string,
  { query, group, special }: ItemSearch,
) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...listsKey, 'found', key, version, query, group, special],
    queryFn: async ({ pageParam }): Promise<Schemas['ClinicalListFound']> => {
      const { data } = await shell.api.POST(
        '/platform/clinical-lists/{key}/versions/{version}/items/search',
        {
          params: { path: { key, version } },
          body: { query: query === '' ? null : query, group, special, cursor: pageParam },
        },
      );
      if (!data) throw new Error('POST …/items/search failed');
      return data;
    },
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.next,
    // The rows and the groups stay while the next word is looked up.
    placeholderData: (before) => before,
    ...QUIET,
  });
}

export function useListDiff(key: ListKey, version: string, from: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...listsKey, 'diff', key, version, from],
    queryFn: async (): Promise<ListDiff> => {
      const { data } = await shell.api.GET(
        '/platform/clinical-lists/{key}/versions/{version}/diff',
        { params: { path: { key, version }, query: { from } } },
      );
      if (!data) throw new Error('GET …/diff failed');
      return data;
    },
    ...QUIET,
  });
}

interface Words {
  tab: ClinicalSetupKey;
  title: ClinicalSetupKey;
  text: ClinicalSetupKey;
  hidden: ClinicalSetupKey;
  count: ClinicalSetupKey;
  enable: ClinicalSetupKey;
  hide: ClinicalSetupKey;
}

export const LIST_WORDS: Readonly<Record<ListKey, Words>> = {
  diagnoses: {
    tab: 'listDiagnoses',
    title: 'listDiagnosesTitle',
    text: 'listDiagnosesText',
    hidden: 'listDiagnosesHidden',
    count: 'countDiagnoses',
    enable: 'enableDiagnosesText',
    hide: 'hideDiagnosesText',
  },
  allergens: {
    tab: 'listAllergens',
    title: 'listAllergensTitle',
    text: 'listAllergensText',
    hidden: 'listAllergensHidden',
    count: 'countAllergens',
    enable: 'enableAllergensText',
    hide: 'hideAllergensText',
  },
  phrases: {
    tab: 'listPhrases',
    title: 'listPhrasesTitle',
    text: 'listPhrasesText',
    hidden: 'listPhrasesHidden',
    count: 'countPhrases',
    enable: 'enablePhrasesText',
    hide: 'hidePhrasesText',
  },
  vital_ranges: {
    tab: 'listVitalRanges',
    title: 'listVitalRangesTitle',
    text: 'listVitalRangesText',
    hidden: 'listVitalRangesHidden',
    count: 'countVitalRanges',
    enable: 'enableVitalRangesText',
    hide: 'hideVitalRangesText',
  },
  drugs: {
    tab: 'listDrugs',
    title: 'listDrugsTitle',
    text: 'listDrugsText',
    hidden: 'listDrugsHidden',
    count: 'countDrugs',
    enable: 'enableDrugsText',
    hide: 'hideDrugsText',
  },
  rx_templates: {
    tab: 'listRxTemplates',
    title: 'listRxTemplatesTitle',
    text: 'listRxTemplatesText',
    hidden: 'listRxTemplatesHidden',
    count: 'countRxTemplates',
    enable: 'enableRxTemplatesText',
    hide: 'hideRxTemplatesText',
  },
  report_wording: {
    tab: 'listWording',
    title: 'listWordingTitle',
    text: 'listWordingText',
    hidden: 'listWordingHidden',
    count: 'countPhrases',
    enable: 'enableWordingText',
    hide: 'hideWordingText',
  },
  dental_diagnoses: {
    tab: 'listDental',
    title: 'listDentalTitle',
    text: 'listDentalText',
    hidden: 'listDentalHidden',
    count: 'countDiagnoses',
    enable: 'enableDentalText',
    hide: 'hideDentalText',
  },
  consent_texts: {
    tab: 'listConsents',
    title: 'listConsentsTitle',
    text: 'listConsentsText',
    hidden: 'listConsentsHidden',
    count: 'countConsents',
    enable: 'enableConsentsText',
    hide: 'hideConsentsText',
  },
};

/** Whom to name as the reviewer where it is not the general advisor. */
export const REVIEWER_HINT: Readonly<Partial<Record<ListKey, ClinicalSetupKey>>> = {
  dental_diagnoses: 'reviewerHintDental',
};

export const LIST_KEYS = Object.keys(LIST_WORDS) as ListKey[];

export const ROLE_WORD = {
  pharmacist: 'rolePharmacist',
  doctor: 'roleDoctor',
} as const satisfies Record<Schemas['ReviewerRole'], ClinicalSetupKey>;

export type Profession = Schemas['ReviewerProfession'];
/** Each reviews a version of the consents' texts once (B-02-09), in this order on the page. */
export const PROFESSIONS = ['dentist', 'lawyer'] as const satisfies readonly Profession[];
export const PROFESSION_WORD = {
  dentist: 'professionDentist',
  lawyer: 'professionLawyer',
} as const satisfies Record<Profession, ClinicalSetupKey>;
/** Whose review of a version is still waited for; of a list with one review, nobody's by name. */
export const waitedFor = (
  list: ListKey,
  { reviews }: Pick<ListVersion, 'reviews'>,
): Profession[] =>
  list === 'consent_texts'
    ? PROFESSIONS.filter((p) => reviews.every((r) => r.profession !== p))
    : [];

const ROUTE_WORD = {
  oral: 'routeOral',
  mouth: 'routeMouth',
  skin: 'routeSkin',
  eye: 'routeEye',
  ear: 'routeEar',
  nose: 'routeNose',
  inhaled: 'routeInhaled',
  rectal: 'routeRectal',
  vaginal: 'routeVaginal',
  injection: 'routeInjection',
  other: 'routeOther',
} as const satisfies Record<NonNullable<ListItem['drug']>['route'], ClinicalSetupKey>;

/** The two parts of a report sentence's code («referral:closing:thanks»). */
const REPORT_WORD: Readonly<Record<string, ClinicalSetupKey>> = {
  sick_leave: 'reportSickLeave',
  medical_report: 'reportMedical',
  referral: 'reportReferral',
};
const PART_WORD: Readonly<Record<string, ClinicalSetupKey>> = {
  reason: 'partReason',
  closing: 'partClosing',
  addressee: 'partAddressee',
  history: 'partHistory',
  findings: 'partFindings',
  recommendation: 'partRecommendation',
  summary: 'partSummary',
};

const DENTAL_WORD = {
  pulp: 'dentalPulp',
  apical: 'dentalApical',
  caries: 'dentalCaries',
  gum: 'dentalGum',
} as const satisfies Record<NonNullable<ListItem['diagnosisKind']>, ClinicalSetupKey>;

/** What a person reads of an item, whichever list it is of; `code` stays a name for a machine. */
export function itemWords(
  text: SetupText,
  item: ListItem,
  /** «مضغوطات»: the prescription screen's word of a form. */
  formWord: (form: NonNullable<ListItem['drug']>['form']) => string,
): { title: string; detail: string | null } {
  const { drug } = item;
  if (drug !== undefined) {
    const names = drug.tradeNames.join('، ');
    return {
      title: `${item.nameEn ?? item.nameAr ?? item.code} ${drug.strength}`.trim(),
      detail: [
        item.nameEn === null ? null : item.nameAr,
        formWord(drug.form),
        text(ROUTE_WORD[drug.route]),
        drug.groupNameAr,
        names === '' ? null : text('browseTrade', { names }),
      ]
        .filter((part) => part !== null)
        .join(' · '),
    };
  }
  const [report = '', part = ''] = item.code.split(':');
  const [reportKey, partKey] = [REPORT_WORD[report], PART_WORD[part]];
  if (reportKey !== undefined)
    return {
      title: item.nameAr ?? item.code,
      detail: [text(reportKey), partKey === undefined ? null : text(partKey)]
        .filter((word) => word !== null)
        .join(' · '),
    };
  if (item.low !== null && item.high !== null) {
    const vital = item.code.split(':')[0] as Parameters<typeof unitOf>[0];
    return {
      title: rangeName(text, item.code) ?? item.code,
      detail: `${plain(item.low)}–${plain(item.high)} ${unitOf(vital)}`,
    };
  }
  const kind = item.diagnosisKind === undefined ? null : text(DENTAL_WORD[item.diagnosisKind]);
  const english = item.nameAr === null ? null : item.nameEn;
  return {
    title: item.nameAr ?? item.nameEn ?? item.code,
    detail: [kind, english].filter((word) => word !== null).join(' · ') || null,
  };
}
