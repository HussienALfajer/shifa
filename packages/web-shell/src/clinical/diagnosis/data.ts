// The reads and one's own favourites of the diagnosis picker (slice A-07-12; the screen contract's
// «منتقي التشخيص» rows). `start` holds the chart's problems, so it writes an audit row: read once
// per visit opened by its doctor, then kept current here with what this screen itself changes.
// What is typed travels in a body, never in a key or a URL.
import { DIAGNOSIS_RULES } from '@shifa/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalKey, clinicalResult } from '../data.ts';
import {
  type DiagnosisStart,
  isSame,
  type NamedDiagnosis,
  named,
  nameOf,
  type SearchItem,
} from './model.ts';

const SEARCH_WAIT_MS = 250;

export const startKey = (tenantId: string, patientId: string) =>
  [...clinicalKey(tenantId), 'diagnoses', patientId] as const;

export function useDiagnosisStart(tenantId: string, patientId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: startKey(tenantId, patientId),
    queryFn: async (): Promise<DiagnosisStart> => {
      const { data } = await shell.api.GET('/clinical/diagnoses/start', {
        params: { query: { patientId } },
      });
      if (!data) throw new Error('GET /clinical/diagnoses/start failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export type StartRead = ReturnType<typeof useDiagnosisStart>;

/** Puts what this screen changed into the read, without reading the chart again. */
export function useStartChange(tenantId: string, patientId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (change: (start: DiagnosisStart) => DiagnosisStart) => {
      queryClient.setQueryData<DiagnosisStart>(startKey(tenantId, patientId), (old) =>
        old === undefined ? old : change(old),
      );
    },
    [queryClient, tenantId, patientId],
  );
}

export type FavouriteOutcome = 'on' | 'off' | 'limit' | 'failed';

/** Puts a diagnosis among one's favourites, or takes it off. */
export function useFavourite(tenantId: string, patientId: string) {
  const { shell } = useShell();
  const change = useStartChange(tenantId, patientId);
  return async (d: NamedDiagnosis, start: DiagnosisStart): Promise<FavouriteOutcome> => {
    const kept = start.favourites.find((f) => isSame(f, d));
    if (kept) {
      const result = await clinicalResult(() =>
        shell.api.DELETE('/me/diagnosis-favourites/{code}', {
          params: { path: { code: kept.list?.code ?? kept.id } },
        }),
      );
      if (result.kind !== 'ok') return 'failed';
      change((s) => ({ ...s, favourites: s.favourites.filter((f) => f.id !== kept.id) }));
      return 'off';
    }
    const { list } = d;
    const result: ClinicalResult<unknown> =
      list === null
        ? await clinicalResult(() =>
            shell.api.POST('/me/diagnosis-favourites', { body: { text: nameOf(d) } }),
          )
        : await clinicalResult(() =>
            shell.api.PUT('/me/diagnosis-favourites/{code}', {
              params: { path: { code: list.code } },
            }),
          );
    if (result.kind === 'refused' && result.code === 'favourite_limit') return 'limit';
    if (result.kind !== 'ok') return 'failed';
    // A list one is taken off by its code: its id is asked for by nothing here.
    const id = (result.value as { id?: string } | undefined)?.id ?? crypto.randomUUID();
    change((s) => ({ ...s, favourites: [...s.favourites, { ...named(d), id }] }));
    return 'on';
  };
}

export interface ListSearch {
  query: string;
  /** The answer to `query`; null while none is asked or it failed. */
  found: SearchItem[] | null;
  searching: boolean;
  failed: boolean;
  type: (query: string) => void;
}

/**
 * The list's search as one types: the last text typed is the only one answered. `onHidden`: the
 * platform hid the list meanwhile, so nothing more is searched. `visitId`: the visit being written,
 * null on a chart's history.
 */
export function useListSearch(
  visitId: string | null,
  live: boolean,
  onHidden: () => void,
): ListSearch {
  const { shell } = useShell();
  const [state, setState] = useState<Omit<ListSearch, 'type'>>({
    query: '',
    found: null,
    searching: false,
    failed: false,
  });
  const turn = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    turn.current += 1;
    if (timer.current !== null) clearTimeout(timer.current);
  };
  useEffect(() => stop, []);
  const type = (query: string) => {
    stop();
    const mine = turn.current;
    const words = query.trim();
    const asks =
      live && words.length >= DIAGNOSIS_RULES.queryMin && words.length <= DIAGNOSIS_RULES.queryMax;
    // In the same update as the text: nothing of an earlier search can be picked meanwhile.
    setState({ query, found: null, searching: asks, failed: false });
    if (!asks) return;
    timer.current = setTimeout(() => {
      void clinicalResult(() =>
        shell.api.POST('/clinical/diagnoses/search', {
          body: {
            query: words,
            limit: DIAGNOSIS_RULES.resultsMax,
            ...(visitId === null ? {} : { visitId }),
          },
        }),
      ).then((result) => {
        if (turn.current !== mine) return;
        const hidden = result.kind === 'refused' && result.code === 'list_hidden';
        if (hidden) onHidden();
        setState({
          query,
          found: result.kind === 'ok' ? result.value.items : null,
          searching: false,
          failed: result.kind !== 'ok' && !hidden,
        });
      });
    }, SEARCH_WAIT_MS);
  };
  return { ...state, type };
}
