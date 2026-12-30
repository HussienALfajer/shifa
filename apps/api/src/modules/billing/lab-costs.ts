// The lab cost reception wrote on a treatment's line that leaves its draft (spec A-06 criterion 53 and
// gap 61; slice B-02-07): it goes with the line that takes its place, in that one's currency. With no
// such line, or no rate, it is gone, which the audit log says as for one that is cleared: a doctor's
// work on the teeth is never refused for it, and never drops it unseen.
import type { Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import type { RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import type { BranchMoney } from './invoices-store.ts';
import { auditInvoice, movedAmount } from './invoices-writes.ts';

export interface LabCost {
  readonly minor: bigint;
  readonly currency: Currency;
  /** Of the invoice it was on. */
  readonly invoiceId: string;
}
export const labCostOn = (
  row: { readonly id: string; readonly currency: Currency },
  minor: bigint | null,
): LabCost | null => (minor === null ? null : { minor, currency: row.currency, invoiceId: row.id });

/** One `billing.lab_cost_set` for each that nothing holds any more. */
export async function labCostsGone(
  tx: Tx,
  { scope, requestId }: { readonly scope: RequestScope; readonly requestId: string },
  costs: readonly (LabCost | null)[],
): Promise<void> {
  for (const cost of costs) {
    if (!cost) continue;
    await auditInvoice(tx, scope, {
      ...{ requestId, targetId: cost.invoiceId, event: 'billing.lab_cost_set' },
      data: { currency: cost.currency, cleared: true },
    });
  }
}

/** Their sum in `to`, null without any; `gone`: those no rate converts today. */
export function labCostsIn(
  costs: readonly (LabCost | null)[],
  to: Currency,
  m: BranchMoney,
): { readonly minor: bigint | null; readonly gone: readonly LabCost[] } {
  let minor: bigint | null = null;
  const gone: LabCost[] = [];
  for (const cost of costs) {
    if (!cost) continue;
    try {
      minor = (minor ?? 0n) + movedAmount(cost.minor, cost.currency, to, m);
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      gone.push(cost);
    }
  }
  return { minor, gone };
}
