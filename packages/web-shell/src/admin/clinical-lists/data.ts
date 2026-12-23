// The reads of «القوائم السريرية» (slice A-07-15; the screen contract's rows of that name), keyed under
// `['platform', …]` like every admin read, never retried or refetched by themselves; and each list's
// words.
import type { Schemas } from '@shifa/api-client-ts';
import type { ClinicalSetupKey } from '@shifa/i18n';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { rangeName, type SetupText, unitOf } from '../../clinical/setup/text.ts';
import { plain } from '../../clinical/vitals/model.ts';
import { useShell } from '../../providers.tsx';

/** The lists this page shows; those of A-08 (drugs, templates, wording) come with A-08-08. */
export type ListKey = Exclude<
  Schemas['ClinicalList']['key'],
  'drugs' | 'rx_templates' | 'report_wording'
>;
export type ClinicalList = Schemas['ClinicalList'] & { key: ListKey };
export type ListVersions = Schemas['ClinicalListVersions'] & { list: ClinicalList };
export type ListVersion = Schemas['ClinicalListVersion'];
export type ListItem = Schemas['ClinicalListItem'];
export type ListDiff = Schemas['ClinicalListDiff'];

const QUIET = {
  staleTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

const LATER: ReadonlySet<string> = new Set(['drugs', 'rx_templates', 'report_wording']);
const isShown = (list: Schemas['ClinicalList']): list is ClinicalList => !LATER.has(list.key);

export const listsKey = ['platform', 'clinical-lists'] as const;

export function useClinicalLists() {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...listsKey, 'all'],
    queryFn: async (): Promise<ClinicalList[]> => {
      const { data } = await shell.api.GET('/platform/clinical-lists');
      if (!data) throw new Error('GET /platform/clinical-lists failed');
      return data.lists.filter(isShown);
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
      return { ...data, list: { ...data.list, key } };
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
};

export const LIST_KEYS = Object.keys(LIST_WORDS) as ListKey[];

/** What a person reads of an item, whichever list it is of; `code` stays a name for a machine. */
export function itemWords(
  text: SetupText,
  item: ListItem,
): { title: string; detail: string | null } {
  if (item.low !== null && item.high !== null) {
    const vital = item.code.split(':')[0] as Parameters<typeof unitOf>[0];
    return {
      title: rangeName(text, item.code) ?? item.code,
      detail: `${plain(item.low)}–${plain(item.high)} ${unitOf(vital)}`,
    };
  }
  return {
    title: item.nameAr ?? item.nameEn ?? item.code,
    detail: item.nameAr === null ? null : item.nameEn,
  };
}
