// The invoices of an open visit, for who sees prices (slice B-02-08; spec B-02b criteria 3, 4, 10): one
// for each currency, read by the ids the visit names, and again when one changes. «حساب الزيارة» and
// what is said under a treatment both read them here.
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { useSignedIn } from '../../account/data.ts';
import type { Invoice } from '../../billing/invoice-data.ts';
import { holds } from '../../patients/data.ts';
import type { Visit } from '../data.ts';
import { useInvoices } from './invoices.ts';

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
  const sees = holds(useSignedIn(), 'billing.view');
  const ids = [...new Set(visit.services.map((s) => s.invoiceId))];
  const { invoices, isReading, isLost, again } = useInvoices(tenantId, ids, enabled && sees);
  const value = useMemo(
    () => ({
      ...{ sees, isReading, isLost, retry: again },
      invoices: new Map(invoices.map((i) => [i.id, i] as const)),
    }),
    [sees, invoices, isReading, isLost, again],
  );
  return <VisitMoneyContext value={value}>{children}</VisitMoneyContext>;
}
