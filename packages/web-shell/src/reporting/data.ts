// The reports' reads and writes (slice A-12-05; screen contract A-12): keyed by the clinic first, so
// the router drops them on any switch; never repeated by themselves. A report is heavy to work out:
// a minute old, it is shown again without asking. The same query opens the rows, so what is listed is
// what the figure counted.
import type { Schemas } from '@shifa/api-client-ts';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { QUIET } from '../billing/data.ts';
import { refusalOf } from '../billing/errors.ts';
import type { ShellClient } from '../client.ts';
import { isSupport } from '../guard.ts';
import { holds } from '../patients/data.ts';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';
import type { ReportQuery } from './filters.ts';
import type { Report } from './format.ts';
import type { ReportKey } from './text.ts';

export type ReportsHome = Schemas['ReportsHome'];
export type ReportRows = Schemas['ReportRows'];
export type ReportRow = Schemas['ReportRow'];
export type Installment = Schemas['ReportInstallment'];
export type CallRequest = Schemas['InstallmentCallRequest'];
type Api = ShellClient['api'];

export interface ReportsAccess {
  view: boolean;
  export: boolean;
  support: boolean;
}

export function reportsAccess(session: SessionView | undefined): ReportsAccess {
  const support = isSupport(session);
  return {
    view:
      holds(session, 'reports.finance') ||
      holds(session, 'reports.activity') ||
      holds(session, 'billing.view'),
    export: holds(session, 'reports.export') && !support,
    support,
  };
}

/** Why a read was not answered. */
export type ProblemKind = 'denied' | 'timeout' | 'busy' | 'failed';

export class ReportProblem extends Error {
  readonly kind: ProblemKind;
  constructor(kind: ProblemKind) {
    super(`report ${kind}`);
    this.kind = kind;
  }
}

function problemOf(error: unknown, status: number): ReportProblem {
  const { code } = refusalOf(error, status);
  if (status === 403) return new ReportProblem('denied');
  if (code === 'report_timeout') return new ReportProblem('timeout');
  return new ReportProblem(status === 429 ? 'busy' : 'failed');
}

export const kindOf = (error: unknown): ProblemKind =>
  error instanceof ReportProblem ? error.kind : 'failed';

/** The answer, or what it refused with. */
async function answered<T>(
  request: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await request;
  if (data === undefined) throw problemOf(error, response.status);
  return data;
}

const FRESH_MS = 60_000;

export const reportsKey = (tenantId: string) => ['clinic', tenantId, 'reports'] as const;
export const reportKeyOf = (tenantId: string, key: ReportKey, query: ReportQuery) =>
  [...reportsKey(tenantId), 'one', key, query] as const;

export interface HomeQuery {
  month?: string;
  currency?: NonNullable<ReportQuery['currency']>;
}

export function useReportsHome(tenantId: string, query: HomeQuery, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...reportsKey(tenantId), 'home', query],
    queryFn: ({ signal }): Promise<ReportsHome> =>
      answered(shell.api.GET('/reports', { params: { query }, signal })),
    enabled,
    staleTime: FRESH_MS,
    // Another month or currency: the figures stay until the new ones come.
    placeholderData: keepPreviousData,
    ...QUIET,
  });
}

export function useReport(tenantId: string, key: ReportKey, query: ReportQuery, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: reportKeyOf(tenantId, key, query),
    queryFn: ({ signal }): Promise<Report> =>
      answered(shell.api.GET('/reports/{key}', { params: { path: { key }, query }, signal })),
    enabled,
    staleTime: FRESH_MS,
    placeholderData: keepPreviousData,
    ...QUIET,
  });
}

export const useReportRows = (
  tenantId: string,
  key: ReportKey,
  query: ReportQuery,
  rowsKey: string,
  enabled = true,
) => {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...reportsKey(tenantId), 'rows', key, query, rowsKey],
    queryFn: ({ pageParam, signal }): Promise<ReportRows> =>
      answered(
        shell.api.GET('/reports/{key}/rows', {
          params: {
            path: { key },
            query: { ...query, rowsKey, ...(pageParam === null ? {} : { cursor: pageParam }) },
          },
          signal,
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
    staleTime: FRESH_MS,
    ...QUIET,
  });
};

export type CallProblem = 'paid' | 'past' | 'offline' | 'failed';

/** Records a call; asked again after no answer it keeps its command id. */
export async function sendCall(
  api: Api,
  installmentId: string,
  body: CallRequest,
): Promise<{ ok: true; call: Installment['lastCall'] } | { ok: false; problem: CallProblem }> {
  try {
    const { data, error, response } = await api.POST(
      '/reports/installments/{installmentId}/calls',
      { params: { path: { installmentId } }, body },
    );
    if (data) return { ok: true, call: data.lastCall };
    const { code, reason } = refusalOf(error, response.status);
    if (code === 'installment_paid') return { ok: false, problem: 'paid' };
    if (code === 'promise_in_past' || reason === 'promise_in_past')
      return { ok: false, problem: 'past' };
    return { ok: false, problem: response.status >= 500 ? 'offline' : 'failed' };
  } catch {
    return { ok: false, problem: 'offline' };
  }
}
