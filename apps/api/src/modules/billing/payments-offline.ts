// What an offline payment changes in a payment plan (spec A-06 criteria 28, 48, 49; OD-208; slice
// A-06-08), split from payments-plan.ts:
// * the session is the one the device held (`sessionId`): the member's own in the invoices' branch,
//   in any state (a session past its day or closed meanwhile still takes the cash), else
//   rejected `no_session`;
// * the payment is worked out against what the device saw due, so the change it gave is the
//   receipt's; what it applied above what is due now (another device paid, the invoice was
//   voided) becomes the patient's credit in the base currency.
import type { Tx } from '@shifa/db';
import {
  type Currency,
  convert,
  dec,
  type PaymentResult,
  type RateTable,
  toMinor,
} from '@shifa/money';
import { memberOfUser } from '../scheduling/index.ts';
import type { Who } from './invoice-access.ts';
import type { BranchMoney } from './invoices-store.ts';
import { OfflineRejection } from './offline-rejection.ts';
import { lockSession, type SessionRow } from './sessions-store.ts';

/** The offline part of a payment plan. */
/** The device's last snapshot as far as it still counts (offline-rates.ts `snapshotOf`). */
export interface HeldSnapshot {
  at: Date;
  sessionId: string | null;
}

export interface OfflinePlan {
  sessionId: string;
  snapshot: HeldSnapshot;
  /** What the device saw due, in the oldest invoice's currency (a payment's; none for a deposit). */
  dueSeen?: bigint | undefined;
  /** The branch's money with the rates the device saw (checked) in place of today's. */
  money: (m: BranchMoney, branchId: string) => Promise<BranchMoney>;
}

/**
 * The member's own session in the branch that the device held, locked; rejected `no_session`.
 * A session that is not open any more takes the command (as late rows) only when it is the one the
 * device's last snapshot gave it, or it was counted or closed after that snapshot: never an old
 * session a device names that it could not have held.
 */
export async function heldSession(
  tx: Tx,
  who: Who,
  branchId: string,
  sessionId: string,
  snapshot: HeldSnapshot,
): Promise<SessionRow> {
  const me = await memberOfUser(tx, who.scope.userId);
  const row = await lockSession(tx, sessionId);
  if (!row || me === null || row.memberId !== me || row.branchId !== branchId) {
    throw new OfflineRejection('no_session');
  }
  if (row.state === 'open' || row.id === snapshot.sessionId) return row;
  const ended = row.countedAt ?? row.closedAt;
  if (!ended || ended < snapshot.at) throw new OfflineRejection('no_session');
  return row;
}

const RECEIVE = { from: 'receive', to: 'receive' } as const;

/** The device's result with what it applied above `due` moved to the patient's credit. */
export function atRealDue(
  result: PaymentResult,
  due: bigint,
  table: RateTable,
  currency: Currency,
): PaymentResult {
  if (result.applied <= due) return result;
  const excess = result.applied - due;
  const toBase = (minor: bigint) =>
    toMinor(convert(table, currency, table.base, dec(minor), RECEIVE));
  // A residue the clinic kept goes with the excess: one receipt has a rounding or a credit.
  const left = excess + (result.rounding?.minor ?? 0n);
  const moved = { ...result, applied: due, remainder: 0n, overpaid: result.overpaid + excess };
  if (left > 0n) {
    const credit = (result.toCredit?.minor ?? 0n) + toBase(left);
    return { ...moved, rounding: null, toCredit: { currency: table.base, minor: credit } };
  }
  return {
    ...moved,
    rounding: left === 0n ? null : { minor: left, baseEquivalent: -toBase(-left) },
  };
}
