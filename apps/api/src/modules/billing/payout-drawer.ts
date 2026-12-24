// What paying a doctor needs of the drawers and the rates (spec A-12 criteria 20–22; slice A-12-03),
// for the reports module, inside its transaction: the payer's own open drawer and what it holds,
// today's give rate and the cash unit of a currency, and the drawer movement `doctor_payout`
// (negative; positive when a payment is reversed), which counts in the expected cash as any other.
import { cashMovement, cashSession, type Tx } from '@shifa/db';
import { type Currency, majorToMinor } from '@shifa/money';
import { and, asc, eq, ne } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { moneyOf } from './invoices-store.ts';
import { invalid } from './invoices-writes.ts';
import { openSessionFor } from './payments-plan.ts';
import { approverIn, assertCashier, type Who } from './session-access.ts';
import { expectedCash, type SessionRow, zoneOf } from './sessions-store.ts';
import { markFirstPosting, saveSession } from './sessions-writes.ts';
import { activeBranches, billingValues } from './settings-store.ts';

/**
 * The payer's own open drawer, the one in the branch they work in first; 409 `no_open_session`
 * without one, 403 for a member no longer a cashier there, and a payment's other refusals (awaiting
 * approval, past its day).
 */
export async function drawerFor(
  tx: Tx,
  who: Who,
  clock: Clock,
  { lock }: { lock: boolean },
): Promise<SessionRow> {
  const me = await memberOfUser(tx, who.scope.userId);
  const mine =
    me === null
      ? []
      : await tx
          .select({ branchId: cashSession.branchId, state: cashSession.state })
          .from(cashSession)
          .where(and(eq(cashSession.memberId, me), ne(cashSession.state, 'closed')))
          .orderBy(asc(cashSession.openedAt), asc(cashSession.id));
  const found =
    mine.find((s) => s.branchId === who.scope.branchId) ??
    mine.find((s) => s.state === 'open') ??
    mine[0];
  if (!found) throw new ApiError(409, 'no_open_session');
  assertCashier(who, found.branchId);
  return openSessionFor(tx, who, found.branchId, await zoneOf(tx, found.branchId), clock, lock);
}

export interface PayoutMoney {
  base: Currency;
  /** Today's rate row; null for the base currency. */
  rateId: string | null;
  /** Units of the currency per base unit, at the give rate. */
  rate: string;
  /** The smallest amount paid in the currency, in minor units. */
  unit: bigint;
}

/** The rate and unit of `currency` now, in `branchId` (null: the reader's branch, or the first). */
export async function payoutMoney(
  tx: Tx,
  who: Who,
  clock: Clock,
  { currency, branchId }: { currency: Currency; branchId: string | null },
): Promise<PayoutMoney> {
  const { tenantId } = who.scope;
  const at = branchId ?? who.scope.branchId ?? (await activeBranches(tx))[0]?.id;
  if (at === undefined) throw new Error('clinic without a branch');
  const m = await moneyOf(tx, tenantId, at, clock);
  const values = await billingValues(tx, tenantId);
  // Dollars are paid to the cent, as they are received.
  const unit = currency === 'USD' ? 1n : majorToMinor(currency, values.cashUnits[currency]);
  if (currency === m.base) return { base: m.base, rateId: null, rate: '1', unit };
  const rate = m.rates[currency];
  if (!rate) {
    const error = new ApiError(409, 'no_rate_today');
    error.figures = { currency };
    throw error;
  }
  return { base: m.base, rateId: rate.id, rate: rate.give ?? rate.receive, unit };
}

/** What the drawer holds of `currency`; 400 `currency_off` when it does not take it. */
export async function heldIn(tx: Tx, session: SessionRow, currency: Currency): Promise<bigint> {
  const held = (await expectedCash(tx, session.id)).get(currency);
  if (held === undefined) throw invalid('body.currency', 'currency_off');
  return held;
}

/** Whether the payer may be told what the drawer holds: whoever counts it blind may not. */
export const seesHeld = (who: Who, session: SessionRow): boolean =>
  approverIn(who, session.branchId);

/** The movement of a payment (`amount` below zero) or of its reversal, in the locked `session`. */
export async function writePayoutMovement(
  tx: Tx,
  who: Who,
  session: SessionRow,
  { currency, amount, at }: { currency: Currency; amount: bigint; at: Date },
): Promise<string> {
  const { tenantId, userId } = who.scope;
  const [written] = await tx
    .insert(cashMovement)
    .values({
      tenantId,
      sessionId: session.id,
      kind: 'doctor_payout',
      currency,
      amountMinor: amount,
      createdBy: userId,
      createdAt: at,
    })
    .returning({ id: cashMovement.id });
  if (!written) throw new Error('cash movement not written');
  await markFirstPosting(tx, tenantId, at);
  await saveSession(tx, session, at, {});
  return written.id;
}
