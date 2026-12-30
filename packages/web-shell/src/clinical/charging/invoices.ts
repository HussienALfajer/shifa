// Several invoices on one page, for who sees prices (slice B-02-08): of a visit, of an agreement that was
// just made, of a plan that was reduced. Each is read at its own key, where a payment leaves it as it is
// after, so none is read twice.
import { type UseQueryResult, useQueries, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { billingKey, QUIET } from '../../billing/data.ts';
import { type Invoice, invoiceKey } from '../../billing/invoice-data.ts';
import { useShell } from '../../providers.tsx';
import { useQueueSignals } from '../../realtime/index.ts';

/** Something was charged from here: every invoice that is on the screen is read again. */
export function useInvoicesAgain(tenantId: string): () => void {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [...billingKey(tenantId), 'invoices', 'one'] });
  }, [queryClient, tenantId]);
}

const combine = (reads: readonly UseQueryResult<Invoice>[]) => ({
  invoices: reads.flatMap((r) => r.data ?? []),
  isReading: reads.some((r) => r.isFetching && r.data === undefined),
  /** Asked for again: what is shown may be of before. */
  isStale: reads.some((r) => r.isFetching),
  isLost: reads.some((r) => r.isError && r.data === undefined),
});

/** Those of `ids`, in their order; read again when one changes elsewhere. */
export function useInvoices(tenantId: string, ids: readonly string[], enabled: boolean) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const read = useQueries({
    combine,
    queries: ids.map((id) => ({
      queryKey: invoiceKey(tenantId, id),
      queryFn: async (): Promise<Invoice> => {
        const { data } = await shell.api.GET('/billing/invoices/{id}', {
          params: { path: { id } },
        });
        if (!data) throw new Error('GET /billing/invoices/:id failed');
        return data;
      },
      enabled,
      staleTime: 0,
      ...QUIET,
    })),
  });
  const again = useInvoicesAgain(tenantId);
  useQueueSignals((signal) => {
    if (signal.kind !== 'billing.invoice' || !ids.includes(signal.invoiceId)) return;
    void queryClient.invalidateQueries({ queryKey: invoiceKey(tenantId, signal.invoiceId) });
  }, again);
  return { ...read, again };
}
