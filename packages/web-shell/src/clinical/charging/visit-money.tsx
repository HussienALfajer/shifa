// The invoices of an open visit, for who sees prices (slice B-02-08; spec B-02b criteria 3, 4, 10): one
// for each currency, read by the ids the visit names, and again when one changes. «حساب الزيارة» and
// what is said under a treatment both read them here.
import { type UseQueryResult, useQueries, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useMemo } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { billingKey, QUIET } from '../../billing/data.ts';
import { type Invoice, invoiceKey } from '../../billing/invoice-data.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { useQueueSignals } from '../../realtime/index.ts';
import type { Visit } from '../data.ts';

export interface VisitMoney {
  /** This member reads invoices; else no price is shown and none is asked for. */
  readonly sees: boolean;
  readonly invoices: ReadonlyMap<string, Invoice>;
  readonly isReading: boolean;
  readonly isLost: boolean;
  readonly retry: () => void;
}
const NONE: VisitMoney = {
  ...{ sees: false, invoices: new Map(), isReading: false, isLost: false },
  retry: () => undefined,
};
const VisitMoneyContext = createContext(NONE);
export const useVisitMoney = () => useContext(VisitMoneyContext);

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
  isLost: reads.some((r) => r.isError && r.data === undefined),
});

export function VisitMoneyOf({
  tenantId,
  visit,
  enabled,
  children,
}: {
  tenantId: string;
  visit: Visit;
  /** Its card is on the screen. */
  enabled: boolean;
  children: ReactNode;
}) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const sees = holds(useSignedIn(), 'billing.view');
  const ids = [...new Set(visit.services.map((s) => s.invoiceId))];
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
      enabled: enabled && sees,
      staleTime: 0,
      ...QUIET,
    })),
  });
  const again = useInvoicesAgain(tenantId);
  useQueueSignals((signal) => {
    if (signal.kind !== 'billing.invoice' || !ids.includes(signal.invoiceId)) return;
    void queryClient.invalidateQueries({ queryKey: invoiceKey(tenantId, signal.invoiceId) });
  }, again);
  const value = useMemo(
    () => ({
      ...{ sees, isReading: read.isReading, isLost: read.isLost, retry: again },
      invoices: new Map(read.invoices.map((i) => [i.id, i] as const)),
    }),
    [sees, read, again],
  );
  return <VisitMoneyContext value={value}>{children}</VisitMoneyContext>;
}
