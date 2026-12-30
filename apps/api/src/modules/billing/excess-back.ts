// What was paid above what stays on a reduced invoice, given back (spec B-02b criterion 18; slice
// B-02-07): a refund of A-06 for exactly that much of what the invoice was paid, from the lines the
// reduction says. In cash it is in the invoice's own currency, from the member's own open drawer; what
// the cash unit leaves out is the refund's rounding, and an amount below the unit goes to the credit.
// To the credit it is the same share of what the invoice was paid in the base currency.
import type { ExcessAs } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { ceilMinor, dec, floorToUnit, majorToMinor, toBase, toMinor } from '@shifa/money';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import type { Who } from './invoice-access.ts';
import { type InvoiceRow, money, moneyOf } from './invoices-store.ts';
import { openSessionFor } from './payments-plan.ts';
import { seesHeld } from './payout-drawer.ts';
import { invoiceCap } from './refunds-cap.ts';
import { giveTable, noRate, type RefundPlan } from './refunds-plan.ts';
import { keptParts } from './refunds-use.ts';
import { type RefundInput, writeRefund } from './refunds-writes.ts';
import { expectedCash } from './sessions-store.ts';
import { billingValues } from './settings-store.ts';

export interface Excess {
  readonly invoice: InvoiceRow;
  /** In the invoice's currency. */
  readonly amount: bigint;
  readonly from: readonly { readonly id: string; readonly amount: bigint }[];
  readonly as: ExcessAs;
}

/** 403 for cash by a member who may not give money back in the invoice's branch. */
export function assertMayRefund(who: Who, branchId: string): void {
  if (who.permissions.holdsIn(who.principal, 'billing.refund', branchId)) return;
  throw new ApiError(403, 'refund_forbidden');
}

/** Its share of the cap, at least one minor unit; all of it when all that was paid goes back. */
function usedOf(cap: bigint, amount: bigint, paid: bigint): bigint {
  if (amount === paid) return cap;
  const share = (2n * cap * amount + paid) / (2n * paid);
  if (share >= cap) return cap > 1n ? cap - 1n : cap;
  return share > 0n ? share : 1n;
}

/** The invoice is held. The receipt's id, and what it was after all. */
export async function giveBack(
  tx: Tx,
  who: Who,
  clock: Clock,
  { invoice, amount, from, as }: Excess,
  input: RefundInput,
): Promise<{ receiptId: string; as: ExcessAs }> {
  const { tenantId, userId } = who.scope;
  if (as === 'refund') assertMayRefund(who, invoice.branchId);
  const { currency } = invoice;
  const m = await moneyOf(tx, tenantId, invoice.branchId, clock);
  const values = await billingValues(tx, tenantId);
  const cash =
    as === 'refund'
      ? floorToUnit(dec(amount), majorToMinor(currency, values.cashUnits[currency]))
      : 0n;
  const session =
    cash > 0n ? await openSessionFor(tx, who, invoice.branchId, m.zone, clock, true) : null;
  if (session) {
    const holds = (await expectedCash(tx, session.id)).get(currency) ?? 0n;
    if (holds < cash) {
      const error = new ApiError(409, 'drawer_short');
      if (seesHeld(who, session)) error.figures = { holds: money(currency, holds) };
      throw error;
    }
  }
  const memberId = session?.memberId ?? (await memberOfUser(tx, userId));
  if (memberId === null) throw new ApiError(403, 'forbidden');
  const cap = await invoiceCap(tx, invoice.id);
  const used = usedOf(cap.base, amount, invoice.paidMinor);
  const table = giveTable(m);
  const rate = m.rates[currency];
  if (session && currency !== m.base && !rate) throw noRate(currency);
  const inBase = (minor: bigint) => toBase(table, currency, dec(minor), 'give');
  // What was paid of it may be worth less than one minor unit of the base: a credit is of one.
  const total = session ? toMinor(inBase(cash)) : used > 0n ? used : 1n;
  const plan: RefundPlan = {
    ...{ to: session ? 'cash' : 'credit', invoice, currency, session, memberId },
    ...{ patientId: invoice.patientId, branchId: invoice.branchId, fromReceiptId: null },
    ...{ money: m, table, cap, used, total, paidDrop: amount, from },
    lines: session
      ? [
          {
            ...{ currency, amount: cash, invoiceEquivalent: cash, baseEquivalent: total },
            rate: currency === m.base ? '1' : (table.rates[currency]?.give ?? '1'),
            rateId: currency === m.base ? null : (rate?.id ?? null),
          },
        ]
      : [],
    kept: session
      ? keptParts(used, total, ceilMinor(inBase(amount - cash)))
      : { rounding: 0n, exchange: 0n },
  };
  const receiptId = await writeRefund(tx, who.scope, plan, input, clock);
  return { receiptId, as: session ? 'refund' : 'credit' };
}
