// The reads of «أوراق اليوم» (slice A-08-08; the screen contract's «أوراق اليوم» rows): the branch's papers
// of today, read again when a signal says that one was issued, printed, cancelled or taken back, and
// the blank sheets of its doctors, read while there is a connection so that they print without one.
import { REALTIME_RULES } from '@shifa/contracts';
import { queryOptions, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import { useQueueSignals, useRealtimeLive } from '../../realtime/index.ts';
import { clinicalKey } from '../data.ts';
import type { BlankSheet } from '../printing/data.ts';
import type { TodayDocuments } from './papers-model.ts';

const QUIET = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

export const papersKey = (tenantId: string, branchId: string | null) =>
  [...clinicalKey(tenantId), 'papers', branchId] as const;

/** 403: the right was taken away while the page was open. */
export class PapersDenied extends Error {}

export function useTodaysPapers(
  tenantId: string,
  branchId: string | null,
  doctorId: string | null,
  enabled: boolean,
) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...papersKey(tenantId, branchId), doctorId],
    queryFn: async (): Promise<TodayDocuments> => {
      // The words typed stay on this page: they narrow what is already here.
      const { data, response } = await shell.api.POST('/clinical/documents/today', {
        body: { query: null, doctorId, state: null },
      });
      if (response.status === 403) throw new PapersDenied();
      if (!data) throw new Error('POST /clinical/documents/today failed');
      return data;
    },
    enabled: enabled && tenantId !== '' && branchId !== null,
    staleTime: 0,
    networkMode: 'always',
    ...QUIET,
  });
}

/** Reads the papers again on a signal of theirs, and from time to time while none can be heard. */
export function usePapersSignal(tenantId: string, branchId: string): void {
  const queryClient = useQueryClient();
  const live = useRealtimeLive();
  const reread = () => {
    void queryClient.invalidateQueries({ queryKey: papersKey(tenantId, branchId) });
  };
  useQueueSignals((signal) => {
    if (signal.kind === 'clinical.documents' && signal.branchId === branchId) reread();
  }, reread);
  useEffect(() => {
    if (live) return;
    let every: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      every = setInterval(() => {
        void queryClient.invalidateQueries({ queryKey: papersKey(tenantId, branchId) });
      }, REALTIME_RULES.pollMs);
    }, REALTIME_RULES.offlineBeforePollMs);
    return () => {
      clearTimeout(start);
      clearInterval(every);
    };
  }, [live, queryClient, tenantId, branchId]);
}

const blankSheetQuery = (
  shell: ShellClient,
  tenantId: string,
  branchId: string | null,
  doctorId: string | null,
) =>
  queryOptions({
    queryKey: [...clinicalKey(tenantId), 'blank-sheet', branchId, doctorId],
    queryFn: async (): Promise<BlankSheet> => {
      const { data } = await shell.api.GET('/clinical/blank-sheet', {
        params: { query: { doctorId: doctorId ?? '' } },
      });
      if (!data) throw new Error('GET /clinical/blank-sheet failed');
      return data;
    },
    enabled: tenantId !== '' && branchId !== null && doctorId !== null,
    // The letterhead may have changed since: read again at each opening, and kept without a line.
    staleTime: 60_000,
    gcTime: Number.POSITIVE_INFINITY,
    networkMode: 'always',
    ...QUIET,
  });

export function useBlankSheet(tenantId: string, branchId: string | null, doctorId: string | null) {
  const { shell } = useShell();
  return useQuery(blankSheetQuery(shell, tenantId, branchId, doctorId));
}

/** Read before one is asked for, so that each doctor's sheet is here when the line is not. */
export function useBlankSheetsAhead(
  tenantId: string,
  branchId: string | null,
  doctorIds: readonly string[],
): void {
  const { shell } = useShell();
  useQueries({
    queries: doctorIds.map((id) => blankSheetQuery(shell, tenantId, branchId, id)),
  });
}
