// The plan, refund and void writes and the patient's balance reads (slice A-06-11b; screen contract
// rows «التقسيط والاسترداد والإلغاء» and «حساب المريض»): keyed beside A-06-10's and A-06-11a's,
// never retried or refetched by themselves. A refund carries `commandId` and `deviceTime`, kept
// until the server answers, so a retry after a lost answer is the same refund; the plan and the
// void carry the invoice's `version` (409 `stale` holds the fresh invoice). The balance and the
// movements are read with `billing.view`; a 404 (a doctor's other patient) draws no card.
import type { Schemas } from '@shifa/api-client-ts';
import { type QueryClient, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';
import { billingKey, QUIET, reportsKey } from './data.ts';
import { type BillingOutcome, sendBilling } from './errors.ts';
import { type Command, type Invoice, invoiceKey } from './invoice-data.ts';

export type PlanRequest = Schemas['PlanRequest'];
export type RefundPreview = Schemas['RefundPreview'];
export type RefundPreviewRequest = Schemas['RefundPreviewRequest'];
export type RefundRequest = Schemas['RefundRequest'];
export type RefundResult = Schemas['RefundResult'];
export type RefundReasonCode = Schemas['RefundReasonCode'];
export type VoidReasonCode = Schemas['VoidReasonCode'];
export type InvoiceVoidResult = Schemas['InvoiceVoidResult'];
export type PatientBalance = Schemas['PatientBalance'];
export type PatientMovements = Schemas['PatientMovements'];
export type PatientMovement = PatientMovements['items'][number];

export const balanceKey = (tenantId: string, patientId: string) =>
  [...billingKey(tenantId), 'patients', patientId, 'balance'] as const;

/**
 * After a write: the invoices the server answered go in the cache as they are, and the rest of
 * billing (lists, the balance, the movements) is read again. The answered invoices are not read
 * again: the answer is already the invoice as it now stands.
 */
export function settleInvoices(queryClient: QueryClient, tenantId: string, invoices: Invoice[]) {
  const ids = new Set(invoices.map((inv) => inv.id));
  for (const inv of invoices) queryClient.setQueryData(invoiceKey(tenantId, inv.id), inv);
  void queryClient.invalidateQueries({ queryKey: reportsKey(tenantId) });
  const one = invoiceKey(tenantId, '').slice(0, -1);
  void queryClient.invalidateQueries({
    queryKey: billingKey(tenantId),
    predicate: (query) => {
      const key = query.queryKey;
      const isOne = one.every((part, n) => key[n] === part);
      return !(isOne && ids.has(String(key[one.length])));
    },
  });
}

/** What a member may do beyond charging: refund, void (both off in a support session). */
export function accountAccess(session: SessionView | null | undefined) {
  const has = (key: string) => session?.permissions.includes(key) === true;
  const support = session?.support !== undefined && session.support !== null;
  return {
    view: has('billing.view'),
    charge: has('billing.charge') && !support,
    refund: has('billing.refund') && !support,
    void: has('billing.void') && !support,
  };
}

type Api = ReturnType<typeof useShell>['shell']['api'];

export function accountWrites(api: Api) {
  return {
    plan: (inv: Invoice, body: Omit<PlanRequest, 'expectVersion'>) =>
      sendBilling(() =>
        api.PUT('/billing/invoices/{id}/plan', {
          params: { path: { id: inv.id } },
          body: { ...body, expectVersion: inv.version },
        }),
      ),
    refundPreview: (body: RefundPreviewRequest): Promise<BillingOutcome<RefundPreview>> =>
      sendBilling(() => api.POST('/billing/refunds/preview', { body })),
    refund: (body: RefundRequest): Promise<BillingOutcome<RefundResult>> =>
      sendBilling(() => api.POST('/billing/refunds', { body })),
    void: (
      inv: Invoice,
      body: { reasonCode: VoidReasonCode; note?: string; reopenWithLines: boolean },
    ): Promise<BillingOutcome<InvoiceVoidResult>> =>
      sendBilling(() =>
        api.POST('/billing/invoices/{id}/void', {
          params: { path: { id: inv.id } },
          body: { ...body, expectVersion: inv.version },
        }),
      ),
  };
}

export class BalanceReadError extends Error {
  constructor(readonly status: number) {
    super(`GET /billing/patients/:id/balance failed (${String(status)})`);
  }
}

/** GET /billing/patients/:patientId/balance. */
export function usePatientBalance(tenantId: string, patientId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: balanceKey(tenantId, patientId),
    queryFn: async (): Promise<PatientBalance> => {
      const { data, response } = await shell.api.GET('/billing/patients/{patientId}/balance', {
        params: { path: { patientId } },
      });
      if (!data) throw new BalanceReadError(response.status);
      return data;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

/** GET /billing/patients/:patientId/movements?cursor=, a page at a time (improvement 15). */
export function usePatientMovements(tenantId: string, patientId: string, enabled: boolean) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...balanceKey(tenantId, patientId), 'movements'],
    queryFn: async ({ pageParam }): Promise<PatientMovements> => {
      const { data } = await shell.api.GET('/billing/patients/{patientId}/movements', {
        params: {
          path: { patientId },
          query: pageParam === null ? {} : { cursor: pageParam },
        },
      });
      if (!data) throw new Error('GET /billing/patients/:id/movements failed');
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

export type { Command };
