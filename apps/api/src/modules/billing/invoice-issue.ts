// Issuing a draft (spec A-06 criteria 3, 13; B-02b criterion 12), by the drawer's `issue` and by an
// agreement of installments: the clinic's next number of the year, the snapshot of the base it was
// saved with, the first posting's lock and the draft's deposits. The caller holds the clinic's setup
// row, so that numbers follow one another, then the draft.
import { billingSetup, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { todayIn } from '../scheduling/index.ts';
import { settleDeposits } from './deposit-issue.ts';
import { baseTotalOf } from './invoice-rules.ts';
import type { BranchMoney, InvoiceRow, LineRow } from './invoices-store.ts';
import { auditInvoice, nextNumber, saveInvoice } from './invoices-writes.ts';
import { billingValues, type lockSetup } from './settings-store.ts';

export interface Issuing {
  readonly scope: RequestScope;
  readonly clock: Clock;
  readonly requestId: string;
  /** The setup row as it was locked. */
  readonly setup: Pick<Awaited<ReturnType<typeof lockSetup>>, 'firstPostingAt'>;
  readonly m: BranchMoney;
}

export async function issueDraft(
  tx: Tx,
  row: InvoiceRow,
  lines: readonly LineRow[],
  { scope, clock, requestId, setup, m }: Issuing,
): Promise<InvoiceRow> {
  // Issue keeps the snapshot the draft was saved with (review N1); a base changed since the save
  // takes a new base total, and so does a draft saved before its currency had a rate: it has no
  // base total to keep (audit BIL-7).
  const values = await billingValues(tx, scope.tenantId);
  const base = baseTotalOf(m.base, m.rates, row.currency, row.totalMinor);
  const rebased =
    row.baseCurrency === values.base && row.baseTotalMinor !== null
      ? {}
      : {
          baseCurrency: m.base,
          baseTotalMinor: base?.minor ?? null,
          baseRateId: base?.rate?.id ?? null,
          baseRate: base?.rate?.receive ?? null,
        };
  const at = clock.now();
  const year = Number.parseInt(todayIn(m.zone, clock).slice(0, 4), 10);
  const number = await nextNumber(tx, scope.tenantId, year);
  if (setup.firstPostingAt === null) {
    await tx
      .update(billingSetup)
      // The base locks as it stands now (criterion 3), stored so the cascade never moves it.
      .set({ firstPostingAt: at, lockedBase: values.base })
      .where(eq(billingSetup.tenantId, scope.tenantId));
  }
  // A draft's deposits count now; what they held above the total becomes credit (OD-206).
  const deposits = await settleDeposits(tx, scope, row, lines, m, at);
  const saved = await saveInvoice(tx, row, scope, at, {
    // Nothing to pay: a zero-total invoice is paid as it is issued (A-06-06, review N8).
    state: row.totalMinor === 0n ? 'paid' : (deposits?.state ?? 'issued'),
    ...(deposits ? { paidMinor: deposits.paidMinor } : {}),
    numberYear: year,
    number,
    issuedAt: at,
    issuedBy: scope.userId,
    ...rebased,
  });
  await auditInvoice(tx, scope, {
    requestId,
    targetId: row.id,
    event: 'billing.invoice_issued',
    data: {
      currency: row.currency,
      lines: lines.length,
      discounted: row.discountMinor > 0n,
      ...(row.discountReasonCode ? { discountReasonCode: row.discountReasonCode } : {}),
    },
  });
  return saved;
}
