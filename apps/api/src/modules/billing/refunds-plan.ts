// The plan of one refund (spec A-06 criteria 20, 44; A-06-01 gaps 22–24; OD-205; slice A-06-07),
// shared by the preview and the refund, inside the caller's clinic transaction:
// * the target: an invoice, a receipt of one invoice (400 `refund_target` for a receipt of several
//   or a refund), or the patient's credit (cash only); `billing.view` reach in its branch (404),
//   then `billing.refund` there (403);
// * to cash: the member's own open session in that branch (A-06-06's session errors); to credit:
//   none; offline (A-06-08), the session the device held (payments-offline.ts) and the rates it saw;
// * the lines at today's give rates: the cashier's, or by default each original currency's net
//   in the order it was paid, the rest of the cap rounded down to the cash unit; their worth in
//   base must stay within the cap (409 `refund_exceeds_paid` with `cap`), but offline, where the
//   cash was already given, within what was paid (`offlineUse`);
// * what the invoice was paid falls in proportion to what the refund uses of the cap (all of it
//   when the whole cap goes back; offline, by what was handed over in the invoice's currency), and
//   is owed again (OD-205).
import { NotFoundException } from '@nestjs/common';
import type { RefundPreviewRequest } from '@shifa/contracts';
import { receipt, receiptInvoice, type Tx } from '@shifa/db';
import {
  type Currency,
  ceilMinor,
  convert,
  dec,
  floorToUnit,
  fromBase,
  majorToMinor,
  type RateTable,
  toBase,
  toMinor,
} from '@shifa/money';
import { eq } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { creditBalance, lockCredit } from './credit-store.ts';
import { depositChart } from './deposit-target.ts';
import { readReach, type Who } from './invoice-access.ts';
import {
  type BranchMoney,
  findInvoice,
  type InvoiceRow,
  lockInvoice,
  moneyOf,
} from './invoices-store.ts';
import { invalid } from './invoices-writes.ts';
import { OfflineRejection } from './offline-rejection.ts';
import { type HeldSnapshot, heldSession } from './payments-offline.ts';
import { openSessionFor } from './payments-plan.ts';
import { type Cap, emptyCap, invoiceCap, receiptCap, receiptOwn } from './refunds-cap.ts';
import { dropShare, keptParts, offlineUse } from './refunds-use.ts';
import type { SessionRow } from './sessions-store.ts';
import { billingValues } from './settings-store.ts';

export interface RefundLine {
  currency: Currency;
  amount: bigint;
  rate: string;
  rateId: string | null;
  /** Worth in the receipt's currency and in base, at the give rate. */
  invoiceEquivalent: bigint;
  baseEquivalent: bigint;
}

export interface RefundPlan {
  to: 'cash' | 'credit';
  invoice: InvoiceRow | null;
  patientId: string;
  branchId: string;
  /** The receipt it gives back from, when named. */
  fromReceiptId: string | null;
  money: BranchMoney;
  table: RateTable;
  session: SessionRow | null;
  memberId: string;
  /** The receipt's currency: the invoice's, or the base for credit. */
  currency: Currency;
  cap: Cap;
  lines: RefundLine[];
  /** Σ of the lines in base (to cash), or what goes to credit. */
  total: bigint;
  /** What the refund uses of the cap: the total, or the whole cap when it all goes back. */
  used: bigint;
  /** `used` less `total` (refunds-use.ts): the cash unit's cut, and the rates' move (signed). */
  kept: { rounding: bigint; exchange: bigint };
  /** What the invoice's paid amount falls by. */
  paidDrop: bigint;
  /** The lines it leaves, when they are said; else the last lines first. */
  from?: readonly { readonly id: string; readonly amount: bigint }[];
}

interface Context {
  tx: Tx;
  who: Who;
  clock: Clock;
}

type Body = Pick<RefundPreviewRequest, 'receiptId' | 'invoiceId' | 'patientId' | 'to' | 'lines'>;

export function giveTable(m: BranchMoney): RateTable {
  const rates: Partial<Record<Currency, { receive: string; give: string }>> = {};
  for (const [c, r] of Object.entries(m.rates) as [
    Currency,
    NonNullable<BranchMoney['rates'][Currency]>,
  ][]) {
    rates[c] = { receive: r.receive, give: r.give ?? r.receive };
  }
  return { base: m.base, rates };
}

export const noRate = (currency: Currency): ApiError => {
  const error = new ApiError(409, 'no_rate_today');
  error.figures = { currency };
  return error;
};

/** The invoice or chart a refund gives back from, and the receipt when one is named. */
async function targetOf(ctx: Context, body: Body, lock: boolean) {
  const { tx, who } = ctx;
  let invoiceId = body.invoiceId ?? null;
  let fromReceipt: typeof receipt.$inferSelect | null = null;
  if (body.receiptId !== undefined) {
    const [row] = await tx.select().from(receipt).where(eq(receipt.id, body.receiptId));
    if (!row) throw new NotFoundException();
    await readReach(tx, who, row);
    const paid = await tx
      .select({ invoiceId: receiptInvoice.invoiceId })
      .from(receiptInvoice)
      .where(eq(receiptInvoice.receiptId, row.id));
    if (row.kind === 'refund' || paid.length > 1) throw invalid('body.receiptId', 'refund_target');
    fromReceipt = row;
    invoiceId = paid[0]?.invoiceId ?? null;
    if (invoiceId === null) {
      if (body.to === 'credit') throw invalid('body.to', 'refund_target');
      return { invoice: null, patientId: row.patientId, branchId: row.branchId, fromReceipt };
    }
  }
  if (invoiceId !== null) {
    const invoice = lock ? await lockInvoice(tx, invoiceId) : await findInvoice(tx, invoiceId);
    if (!invoice) throw new NotFoundException();
    await readReach(tx, who, invoice);
    return { invoice, patientId: invoice.patientId, branchId: invoice.branchId, fromReceipt };
  }
  const patientId = body.patientId ?? '';
  if (body.to === 'credit') throw invalid('body.patientId', 'refund_target');
  const branchId = await depositChart(tx, who, patientId);
  return { invoice: null, patientId, branchId, fromReceipt: null };
}

/**
 * The default lines: each original currency's net in turn, the rest rounded down to the unit.
 * `cut`: what the cash units left out, in base.
 */
function defaultLines(cap: Cap, base: Currency, units: Record<Currency, bigint>, table: RateTable) {
  const out: { currency: Currency; amount: bigint }[] = [];
  let left = cap.base;
  let cut = dec('0');
  const order = cap.perCurrency.size > 0 ? [...cap.perCurrency] : [[base, cap.base] as const];
  for (const [c, net] of order) {
    if (left <= 0n) break;
    const room = fromBase(table, c, dec(left.toString()), 'give');
    const paid = dec(net.toString());
    const exact = paid.lessThan(room) ? paid : room;
    const amount = floorToUnit(exact, units[c]);
    cut = cut.plus(toBase(table, c, exact.minus(amount.toString()), 'give'));
    if (amount <= 0n) continue;
    out.push({ currency: c, amount });
    left -= toMinor(toBase(table, c, dec(amount.toString()), 'give'));
  }
  return { lines: out, cut: ceilMinor(cut) };
}

/** The offline part of a refund plan: the session the device held, the rates it saw. */
export interface OfflineRefund {
  sessionId?: string | undefined;
  snapshot: HeldSnapshot;
  /** When the cash was given: the command's time, by the server's clock. */
  takenAt: Date;
  money: (m: BranchMoney, branchId: string) => Promise<BranchMoney>;
}

async function sessionOf(
  ctx: Context,
  body: Body,
  m: BranchMoney,
  branchId: string,
  lock: boolean,
  offline: OfflineRefund | undefined,
  invoice: InvoiceRow | null,
): Promise<SessionRow | null> {
  if (body.to !== 'cash') return null;
  if (!offline) return openSessionFor(ctx.tx, ctx.who, branchId, m.zone, ctx.clock, lock);
  const { sessionId } = offline;
  if (sessionId === undefined) throw new OfflineRejection('no_session');
  return heldSession(
    ctx.tx,
    ctx.who,
    branchId,
    { ...offline, sessionId },
    {
      rates: m.rates,
      invoices: invoice ? [invoice] : [],
    },
  );
}

export async function refundPlan(
  ctx: Context,
  body: Body,
  lock: boolean,
  offline?: OfflineRefund,
): Promise<RefundPlan> {
  const { tx, who } = ctx;
  const { invoice, patientId, branchId, fromReceipt } = await targetOf(ctx, body, lock);
  if (!who.permissions.holdsIn(who.principal, 'billing.refund', branchId)) {
    throw new ApiError(403, 'forbidden');
  }
  const today = await moneyOf(tx, who.scope.tenantId, branchId, ctx.clock);
  const m = offline ? await offline.money(today, branchId) : today;
  const session = await sessionOf(ctx, body, m, branchId, lock, offline, invoice);
  const memberId = session?.memberId ?? (await memberOfUser(tx, who.scope.userId));
  if (memberId === null) throw new ApiError(403, 'forbidden');
  const whole = invoice ? await invoiceCap(tx, invoice.id) : null;
  let cap: Cap;
  if (fromReceipt) cap = await receiptCap(tx, fromReceipt, invoice?.id ?? null);
  else if (whole) cap = whole;
  else cap = emptyCap();
  if (!invoice) {
    // The credit is spent: hold it as a payment spending credit does (one spender at a time).
    if (lock) await lockCredit(tx, who.scope.tenantId, patientId);
    const balance = await creditBalance(tx, [patientId]);
    cap = { ...emptyCap(), base: cap.base > 0n && cap.base < balance ? cap.base : balance };
  }
  const table = giveTable(m);
  const values = await billingValues(tx, who.scope.tenantId);
  const units = {
    SYP: majorToMinor('SYP', values.cashUnits.SYP),
    TRY: majorToMinor('TRY', values.cashUnits.TRY),
    USD: majorToMinor('USD', values.cashUnits.USD),
  };
  const currency = invoice?.currency ?? m.base;
  const asked =
    body.to === 'credit'
      ? { lines: [], cut: 0n }
      : body.lines === undefined
        ? defaultLines(cap, m.base, units, table)
        : {
            lines: body.lines.map((l) => ({ currency: l.currency, amount: BigInt(l.amount) })),
            cut: 0n,
          };
  const lines = asked.lines.map((l, i): RefundLine => {
    if (!m.enabled.includes(l.currency)) {
      throw invalid(`body.lines.${String(i)}.currency`, 'refund_currency');
    }
    if (l.currency !== m.base && !m.rates[l.currency]) throw noRate(l.currency);
    if (currency !== m.base && !m.rates[currency]) throw noRate(currency);
    const amount = dec(l.amount.toString());
    return {
      currency: l.currency,
      amount: l.amount,
      rate: l.currency === m.base ? '1' : (table.rates[l.currency]?.give ?? '1'),
      rateId: l.currency === m.base ? null : (m.rates[l.currency]?.id ?? null),
      invoiceEquivalent: toMinor(
        convert(table, l.currency, currency, amount, { from: 'give', to: 'give' }),
      ),
      baseEquivalent: toMinor(toBase(table, l.currency, amount, 'give')),
    };
  });
  const given = lines.reduce((s, l) => s + l.baseEquivalent, 0n);
  // To credit, or the default lines: all that is left goes back (the unit's remainder is kept).
  const whole_ = body.to === 'credit' || body.lines === undefined;
  const total = body.to === 'credit' ? cap.base : given;
  // Offline the cash was already given: its worth at the give rate neither refuses nor sizes it.
  const handed = offline !== undefined && !whole_;
  const held = handed
    ? offlineUse({
        cap,
        whole: whole?.base ?? 0n,
        invoice,
        own:
          invoice && fromReceipt
            ? await receiptOwn(tx, fromReceipt.id, invoice)
            : (invoice?.paidMinor ?? 0n),
        lines,
        total,
        worth: ({ currency: c, amount }) =>
          c === m.base || table.rates[c] ? toBase(table, c, dec(amount), 'give') : null,
      })
    : null;
  if (handed ? held === null : total > cap.base || total <= 0n) {
    const error = new ApiError(409, 'refund_exceeds_paid');
    error.figures = {
      cap: {
        base: { currency: m.base, minor: cap.base.toString() },
        perCurrency: [...cap.perCurrency].map(([c, v]) => ({ currency: c, minor: v.toString() })),
      },
    };
    throw error;
  }
  const used = held?.used ?? (whole_ ? cap.base : total);
  let paidDrop = held?.paidDrop ?? 0n;
  if (!held && invoice && whole && whole.base > 0n) {
    paidDrop = dropShare(invoice.paidMinor, used, whole.base);
  }
  return {
    to: body.to,
    invoice,
    patientId,
    branchId,
    fromReceiptId: fromReceipt?.id ?? null,
    money: m,
    table,
    session,
    memberId,
    currency,
    cap,
    lines,
    total,
    used,
    kept: keptParts(used, total, asked.cut),
    paidDrop,
  };
}
