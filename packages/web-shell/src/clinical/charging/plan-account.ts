// The account of a plan (slice B-02-08; spec B-02b criterion 16): what it comes to, what was done, and
// its invoices, as the server adds them up. The read is audited: once per opening, and again after what
// changed it. Beside the invoices' own keys, so a payment made here makes it old too.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { billingKey } from '../../billing/data.ts';
import { useShell } from '../../providers.tsx';
import { ONCE, recordRead } from '../chart/data.ts';
import type { AnyItem } from '../plans/draft.ts';

export type PlanAccount = Schemas['PlanAccount'];
export type PlanInvoice = Schemas['PlanInvoice'];

export function usePlanAccount(
  tenantId: string,
  { id: planId, items }: { id: string; items: readonly AnyItem[] },
  enabled: boolean,
) {
  const { shell } = useShell();
  // What was done or charged since makes another account.
  const now = items.map((i) => [i.id, i.state, Boolean(i.charged)].join(':')).join();
  return useQuery({
    queryKey: [...billingKey(tenantId), 'plan-account', planId, now],
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/billing/plans/{id}/account', { params: { path: { id: planId } } }),
      ),
    enabled,
    ...ONCE,
  });
}
export type AccountRead = ReturnType<typeof usePlanAccount>;

/** The one a payment is for: the longest overdue, then the next to come, then any that owes. */
export function firstOwing(invoices: readonly PlanInvoice[]): PlanInvoice | null {
  const owing = invoices.filter(
    (i) => i.state !== 'draft' && i.state !== 'voided' && BigInt(i.balance.minor) > 0n,
  );
  const day = (i: PlanInvoice) => i.nextInstallment?.dueDate ?? '9999';
  return owing.toSorted((a, b) => (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0))[0] ?? null;
}

/** Whether the sums hold more than the invoices this member may open: those are of another branch. */
export const hidesInvoices = ({ parts, invoices }: PlanAccount): boolean =>
  parts.some(({ currency, invoiced }) => {
    const shown = invoices
      .filter((i) => i.due.currency === currency && i.state !== 'draft' && i.state !== 'voided')
      .reduce((n, i) => n + BigInt(i.due.minor), 0n);
    return BigInt(invoiced.minor) > shown;
  });
