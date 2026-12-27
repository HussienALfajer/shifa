// The doctors' statements and «كشفي» (slice A-12-06; screen contract A-12): read under the reports'
// key, so a payment anywhere makes them old too, and never repeated by themselves. A write answers
// with the statement as it is now, which takes the place of the one on the page. A lost answer is
// `offline`: the dialog keeps its command id, so the retry is the same approval or payment.
import type { Schemas } from '@shifa/api-client-ts';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { billingKey, QUIET, reportsKey } from '../../billing/data.ts';
import { type BillingRefusal, sendBilling } from '../../billing/errors.ts';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import { answered } from '../data.ts';

export type Statement = Schemas['Statement'];
export type StatementHead = Schemas['StatementHead'];
export type StatementList = Schemas['StatementList'];
export type Payout = Schemas['Payout'];
export type PayoutPreview = Schemas['PayoutPreview'];
export type PayoutAsk = Schemas['PayoutPreviewRequest'];
type Api = ShellClient['api'];

/** One statement: a doctor's, or the reader's own. */
export interface Which {
  /** Null: the reader's own («كشفي»). */
  memberId: string | null;
  month: string;
}

const FRESH_MS = 60_000;

const listKey = (tenantId: string) => [...reportsKey(tenantId), 'statements'] as const;
const mineKey = (tenantId: string) => [...reportsKey(tenantId), 'mine'] as const;
export const oneKey = (tenantId: string, { memberId, month }: Which) =>
  memberId === null
    ? ([...mineKey(tenantId), month] as const)
    : ([...listKey(tenantId), memberId, month] as const);

/** The month's statements; without one, the last month that ended. */
export function useStatements(tenantId: string, month: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...listKey(tenantId), 'list', month],
    queryFn: ({ signal }): Promise<StatementList> =>
      answered(
        shell.api.GET('/commissions/statements', {
          params: { query: month === null ? {} : { month } },
          signal,
        }),
      ),
    staleTime: FRESH_MS,
    ...QUIET,
  });
}

/** Those that wait for an approval, of any month that ended, the oldest first (A-13-02). */
export function useWaitingStatements(tenantId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...listKey(tenantId), 'waiting'],
    queryFn: async ({ signal }): Promise<StatementHead[]> =>
      (await answered(shell.api.GET('/commissions/statements/waiting', { signal }))).items,
    staleTime: 0,
    ...QUIET,
  });
}

export function useMyStatements(tenantId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...mineKey(tenantId), 'list'],
    queryFn: ({ signal }): Promise<Schemas['MyStatements']> =>
      answered(shell.api.GET('/commissions/mine', { signal })),
    staleTime: FRESH_MS,
    ...QUIET,
  });
}

interface Page {
  cursor?: string;
  signal?: AbortSignal;
}

function readPage(api: Api, { memberId, month }: Which, { cursor, signal }: Page = {}) {
  const query = cursor === undefined ? {} : { cursor };
  return answered<Statement>(
    memberId === null
      ? api.GET('/commissions/mine/{month}', {
          params: { path: { month }, query },
          signal: signal ?? null,
        })
      : api.GET('/commissions/statements/{memberId}/{month}', {
          params: { path: { memberId, month }, query },
          signal: signal ?? null,
        }),
  );
}

export function useStatement(tenantId: string, which: Which) {
  const { shell } = useShell();
  return useQuery({
    queryKey: oneKey(tenantId, which),
    queryFn: ({ signal }) => readPage(shell.api, which, { signal }),
    staleTime: FRESH_MS,
    ...QUIET,
  });
}

/** The statement with every line. */
export async function readWhole(api: Api, which: Which): Promise<Statement> {
  const { memberId, month } = which;
  if (memberId !== null)
    return answered(
      api.GET('/commissions/statements/{memberId}/{month}', {
        params: { path: { memberId, month }, query: { all: 'true' } },
      }),
    );
  let page = await readPage(api, which);
  const lines = [...page.lines];
  while (page.nextCursor !== null) {
    page = await readPage(api, which, { cursor: page.nextCursor });
    lines.push(...page.lines);
  }
  // An open month may move between two pages: never a list with a line missing or twice.
  if (lines.length !== page.lineCount) throw new Error('the statement moved while it was read');
  return { ...page, lines };
}

/** What a refusal carries beside its code: the statement as it is now. */
export function freshOf({ figures }: BillingRefusal): Statement | null {
  const fresh = figures['statement'];
  return typeof fresh === 'object' && fresh !== null ? (fresh as Statement) : null;
}

/** Shows `now`, and has all that counts it read again. */
export function useSettle(tenantId: string): (now: Statement) => void {
  const queryClient: QueryClient = useQueryClient();
  return (now) => {
    const key = oneKey(tenantId, now);
    queryClient.setQueryData(key, now);
    const same = JSON.stringify(key);
    void queryClient.invalidateQueries({
      queryKey: reportsKey(tenantId),
      predicate: ({ queryKey }) => JSON.stringify(queryKey) !== same,
    });
    // A payment moves the drawer.
    void queryClient.invalidateQueries({ queryKey: billingKey(tenantId) });
  };
}

export function statementWrites(api: Api) {
  const at = ({ memberId, month }: Statement) => ({ params: { path: { memberId, month } } });
  return {
    approve: (s: Statement, body: Schemas['ApproveStatementRequest']) =>
      sendBilling(() =>
        api.POST('/commissions/statements/{memberId}/{month}/approve', { ...at(s), body }),
      ),
    preview: (s: Statement, body: PayoutAsk) =>
      sendBilling(() =>
        api.POST('/commissions/statements/{memberId}/{month}/payouts/preview', { ...at(s), body }),
      ),
    pay: (s: Statement, body: Schemas['PayoutRequest']) =>
      sendBilling(() =>
        api.POST('/commissions/statements/{memberId}/{month}/payouts', { ...at(s), body }),
      ),
    reverse: (id: string, body: Schemas['ReversePayoutRequest']) =>
      sendBilling(() =>
        api.POST('/commissions/payouts/{id}/reverse', { params: { path: { id } }, body }),
      ),
    live: (memberId: string, on: boolean) =>
      sendBilling(() =>
        api.PUT('/commissions/live/{memberId}', {
          params: { path: { memberId } },
          body: { on },
        }),
      ),
  };
}
