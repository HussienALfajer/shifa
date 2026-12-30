// A draft's totals once a line of it came, changed or left with work done on the teeth (spec B-02b
// criteria 1, 4, 8; slice B-02-07): from its lines as they are stored, nothing priced or converted
// again, so no rule of billing can refuse work that was done.
import type { Tx } from '@shifa/db';
import { Decimal, dec } from '@shifa/money';
import type { RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { storedDiscount } from './invoice-checks.ts';
import { approvalLeft, fitting } from './invoice-drafts.ts';
import { baseTotalOf, type Discount, discountShare, totalsOf } from './invoice-rules.ts';
import {
  type BranchMoney,
  type InvoiceRow,
  type LineRow,
  linesOf,
  moneyOf,
} from './invoices-store.ts';
import { isAgreed, saveInvoice, totalsSet } from './invoices-writes.ts';

/** Who writes, and when. */
export interface LineWriter {
  readonly requestId: string;
  readonly scope: RequestScope;
  readonly clock: Clock;
  readonly at: Date;
  /**
   * The drafts as the command found them, by id. A correction takes a line off and puts another in
   * its place: what reception took off the invoice is measured on what is there in the end.
   */
  readonly found?: Map<string, InvoiceRow>;
  /** Whether an agreement of the visit's patient charges this service for it (`chargedAhead`). */
  readonly isAhead?: (serviceId: string) => Promise<boolean>;
}

function restated(
  row: Pick<InvoiceRow, 'currency'>,
  given: Discount | null,
  lines: readonly LineRow[],
  m: BranchMoney,
) {
  const amounts = lines.map((l) => {
    const [gross, total] = [l.grossMinor, l.totalMinor];
    const off = dec(gross - total);
    return {
      ...{ gross, total, agreed: isAgreed(l), exactGross: dec(gross), exactTotal: dec(total) },
      ownShare: gross === 0n ? new Decimal(0) : off.times(100).dividedBy(dec(gross)),
    };
  });
  // An amount larger than the lines it was given on is what is left of them.
  const discount = fitting(given, amounts);
  const totals = totalsOf(amounts, discount);
  return {
    p: {
      totals,
      share: discountShare(amounts, discount),
      base: baseTotalOf(m.base, m.rates, row.currency, totals.total),
    },
    discount,
  };
}

export async function restate(
  tx: Tx,
  row: InvoiceRow,
  { scope, clock, at, found }: LineWriter,
  currency = row.currency,
): Promise<InvoiceRow> {
  const m = await moneyOf(tx, row.tenantId, row.branchId, clock);
  const lines = await linesOf(tx, [row.id]);
  const first = found?.get(row.id) ?? row;
  found?.set(row.id, first);
  // An amount is of its currency: an empty draft that takes another one has none.
  const was = first.currency === currency || first.discountKind === 'percent' ? first : row;
  const { p, discount } = restated({ currency }, storedDiscount(was), lines, m);
  return saveInvoice(tx, row, scope, at, {
    currency,
    // An empty draft takes the currency of its next line, unless a payment fixed it.
    currencyChosen: lines.length > 0 || row.currencyLock !== null || row.paidMinor > 0n,
    discountKind: discount?.kind ?? null,
    discountValue: discount?.value ?? null,
    discountPct: p.share.toString(),
    // Who approved it saw money of that currency.
    ...(first.currency === currency
      ? { discountApprovedBy: was.discountApprovedBy, ...approvalLeft(was, p) }
      : { discountApprovedBy: null }),
    ...totalsSet(p, m),
  });
}
