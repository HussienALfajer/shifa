// The reads of «السجل السريري» and «التاريخ المرضي» on a chart (slice A-07-13; the screen
// contract's rows). Every answer writes an audit row, so each is read once per opening of the
// chart, when its tab is first shown, and again only after a write of this screen or by «إعادة
// المحاولة»: never on focus, never by polling, never by going back to a tab. Ids only in keys.
import type { Schemas } from '@shifa/api-client-ts';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import type { SessionView } from '../../session.ts';
import { clinicalKey } from '../data.ts';

export type ChartSummary = Schemas['ChartSummary'];
export type TimelineItem = Schemas['TimelineItem'];
export type ChartVisit = Schemas['ChartVisit'];
export type VitalTrend = Schemas['VitalTrend'];
export type PatientHistory = Schemas['PatientHistory'];
export type TimelineType = 'all' | 'visits' | 'prescriptions' | 'reports' | 'files';

export interface TimelineFilter {
  type: TimelineType;
  doctorId: string | null;
}
export const NO_FILTER: TimelineFilter = { type: 'all', doctorId: null };

export const recordKey = (tenantId: string, id: string) =>
  [...clinicalKey(tenantId), 'chart', id] as const;
export const historyKey = (tenantId: string, id: string) =>
  [...recordKey(tenantId, id), 'history'] as const;

/**
 * Why nothing of the record is read: the member's role, the owner's own switch, or a patient of
 * another doctor's («مرضاي فقط» reads the member's roles in every branch, the chart this branch's).
 */
export type ClosedWhy = 'role' | 'ownerOff' | 'notYours';

export class RecordDenied extends Error {
  readonly why: ClosedWhy;
  constructor(why: ClosedWhy) {
    super('clinical reading refused');
    this.why = why;
  }
}

/** What a member reads of a chart's record before asking the server, which decides. */
export const readsRecord = (session: SessionView | undefined): boolean =>
  session?.permissions.includes('clinical.notes.view') === true;

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

export async function recordRead<T>(send: () => Promise<Answer<T>>): Promise<T> {
  const { data, error, response } = await send();
  if (response.status === 403) {
    const body = (error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
    throw new RecordDenied(body?.accessReason === 'clinical_toggle_off' ? 'ownerOff' : 'role');
  }
  if (response.status === 404) throw new RecordDenied('notYours');
  if (data === undefined) throw new Error('a clinical read failed');
  return data;
}

/** Read again at each opening of the chart, never by itself while it is open. */
export const ONCE = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export function useAlerts(tenantId: string, id: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...recordKey(tenantId, id), 'alerts'],
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/clinical/patients/{id}/alerts', { params: { path: { id } } }),
      ),
    enabled,
    ...ONCE,
  });
}
export type AlertsRead = ReturnType<typeof useAlerts>;

export function useSummary(tenantId: string, id: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...recordKey(tenantId, id), 'summary'],
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/clinical/patients/{id}/summary', { params: { path: { id } } }),
      ),
    enabled,
    ...ONCE,
  });
}
export type SummaryRead = ReturnType<typeof useSummary>;

export function useTimeline(
  tenantId: string,
  id: string,
  filter: TimelineFilter,
  enabled: boolean,
) {
  const { shell } = useShell();
  const { type, doctorId } = filter;
  return useInfiniteQuery({
    queryKey: [...recordKey(tenantId, id), 'timeline', type, doctorId],
    queryFn: ({ pageParam }) =>
      recordRead(() =>
        shell.api.GET('/clinical/patients/{id}/timeline', {
          params: {
            path: { id },
            query: {
              type,
              ...(doctorId === null ? {} : { doctorId }),
              ...(pageParam === null ? {} : { before: pageParam }),
            },
          },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    // The doctors of the filter stay while another choice is read; its rows are not shown as its.
    placeholderData: keepPreviousData,
    enabled,
    ...ONCE,
  });
}
export type TimelineRead = ReturnType<typeof useTimeline>;

/** A visit read in its row; kept while the row stands. */
export function useBrief(tenantId: string, patientId: string, visitId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...recordKey(tenantId, patientId), 'brief', visitId],
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/clinical/visits/{id}/brief', { params: { path: { id: visitId } } }),
      ),
    enabled,
    ...ONCE,
  });
}

export function useHistory(tenantId: string, id: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: historyKey(tenantId, id),
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/clinical/patients/{id}/history', { params: { path: { id } } }),
      ),
    enabled,
    ...ONCE,
  });
}
export type HistoryRead = ReturnType<typeof useHistory>;
