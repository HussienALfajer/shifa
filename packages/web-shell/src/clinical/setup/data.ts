// The reads of «الإعدادات السريرية» (slice A-07-15; the screen contract's rows of that name): the
// clinic's ranges with the platform's behind them, and «سجل التغييرات» by page. Neither holds a
// patient's data. Read at each opening and after what this page itself changes.
import type { Schemas } from '@shifa/api-client-ts';
import { type QueryClient, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import { type SessionState, sessionQueryKey } from '../../session.ts';
import { clinicalKey } from '../data.ts';

export type ClinicalSettings = Schemas['ClinicalSettings'];
export type ClinicalRange = Schemas['ClinicalRange'];
export type SettingsChange = Schemas['ClinicalSettingsChange'];
export type UpdateSettings = Schemas['UpdateClinicalSettingsRequest'];
export type RangedVital = ClinicalRange['vital'];

const QUIET = {
  staleTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const setupKey = (tenantId: string) => [...clinicalKey(tenantId), 'settings'] as const;
const logKey = (tenantId: string) => [...clinicalKey(tenantId), 'settings-log'] as const;

/** Still signed in to this clinic: an answer that comes later is neither shown nor kept. */
export function isClinicOf(queryClient: QueryClient, tenantId: string): boolean {
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  return known?.kind === 'signed-in' && known.session.tenantId === tenantId;
}

export function useClinicalSetup(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: setupKey(tenantId),
    queryFn: async (): Promise<ClinicalSettings> => {
      const { data } = await shell.api.GET('/clinical/settings');
      if (!data) throw new Error('GET /clinical/settings failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    // Dropped with the page: a form drawn from the cache would start over, with what was typed,
    // when the fresh answer came. Offline the read fails and says so.
    gcTime: 0,
    networkMode: 'always',
    ...QUIET,
  });
}

/** Newest first; read again each time the log opens. */
export function useSettingsLog(tenantId: string) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: logKey(tenantId),
    queryFn: async ({ pageParam }): Promise<Schemas['ClinicalSettingsChanges']> => {
      const { data } = await shell.api.GET('/clinical/settings/changes', {
        params: { query: pageParam === null ? {} : { before: pageParam } },
      });
      if (!data) throw new Error('GET /clinical/settings/changes failed');
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    gcTime: 0,
    ...QUIET,
  });
}
