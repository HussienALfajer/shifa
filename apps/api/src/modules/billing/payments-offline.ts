// What an offline payment changes in a payment plan (spec A-06 criteria 28, 48, 49; OD-208; slice
// A-06-08), split from payments-plan.ts:
// * the session is the one the device held (`sessionId`): the member's own in the invoices' branch,
//   in any state (a session past its day or closed meanwhile still takes the cash), else
//   rejected `no_session`;
// * the payment is worked out against what the device saw due, so the change it gave is the
//   receipt's; the credit it spent is what is still there, and what it applied above what is due
//   now (another device paid, the invoice was voided) becomes the patient's credit in the base
//   currency.
import { OFFLINE_COMMAND_RULES } from '@shifa/contracts';
import { exchangeRate, type Tx } from '@shifa/db';
import {
  type Currency,
  convert,
  dec,
  type PaymentResult,
  type RateTable,
  toMinor,
} from '@shifa/money';
import { inArray, max } from 'drizzle-orm';
import { memberOfUser } from '../scheduling/index.ts';
import type { Who } from './invoice-access.ts';
import type { BranchMoney, InvoiceRow } from './invoices-store.ts';
import { OfflineRejection } from './offline-rejection.ts';
import { lockSession, type SessionRow } from './sessions-store.ts';

/** The device's last snapshot as far as it still counts (offline-rates.ts `snapshotOf`). */
export interface HeldSnapshot {
  at: Date;
  sessionId: string | null;
}

/** The offline part of a payment plan. */
export interface OfflinePlan {
  sessionId: string;
  snapshot: HeldSnapshot;
  /** When the cash moved: the command's time, by the server's clock. */
  takenAt: Date;
  /** What the device saw due, in the oldest invoice's currency (a payment's; none for a deposit). */
  dueSeen?: bigint | undefined;
  /** The branch's money with the rates the device saw (checked) in place of today's. */
  money: (m: BranchMoney, branchId: string) => Promise<BranchMoney>;
}

/** What the command names that the device can only have had from the server. */
interface Named {
  rates: BranchMoney['rates'];
  invoices: readonly InvoiceRow[];
}

/** Whether something the command names did not exist yet at `takenAt`: that is not the true time. */
async function tooEarly(tx: Tx, { rates, invoices }: Named, takenAt: Date): Promise<boolean> {
  // An invoice made on a device was there before the server had it.
  if (invoices.some((i) => i.provisionalDeviceId === null && i.createdAt > takenAt)) return true;
  const ids = Object.values(rates).flatMap((r) => (r.id ? [r.id] : []));
  if (ids.length === 0) return false;
  const [last] = await tx
    .select({ at: max(exchangeRate.createdAt) })
    .from(exchangeRate)
    .where(inArray(exchangeRate.id, ids));
  const at = last?.at ?? null;
  return at !== null && at > takenAt;
}

/**
 * The member's own session in the branch that the device held, locked; rejected `no_session`.
 * A session that is not open any more takes the command (as late rows) only when it is the one the
 * device's last snapshot gave it, or it was counted or closed after that snapshot: never an old
 * session a device names that it could not have held. Nor does an ended session take cash that
 * moved long after its end (`queueMaxAgeHours`): that cash is not that drawer's (security review
 * S2), nor cash said to have moved before a rate or an online invoice it names was there
 * (`tooEarly`). Cash of a weekend offline, taken while the session was open, is not touched by it.
 */
export async function heldSession(
  tx: Tx,
  who: Who,
  branchId: string,
  { sessionId, snapshot, takenAt }: Pick<OfflinePlan, 'sessionId' | 'snapshot' | 'takenAt'>,
  named: Named,
): Promise<SessionRow> {
  const me = await memberOfUser(tx, who.scope.userId);
  const row = await lockSession(tx, sessionId);
  if (!row || me === null || row.memberId !== me || row.branchId !== branchId) {
    throw new OfflineRejection('no_session');
  }
  if (row.state === 'open') return row;
  const ended = row.countedAt ?? row.closedAt;
  const held = row.id === snapshot.sessionId || (ended !== null && ended >= snapshot.at);
  const after = ended === null ? 0 : takenAt.getTime() - ended.getTime();
  if (!held || after > OFFLINE_COMMAND_RULES.queueMaxAgeHours * 3_600_000) {
    throw new OfflineRejection('no_session');
  }
  if (await tooEarly(tx, named, takenAt)) throw new OfflineRejection('no_session');
  return row;
}

const RECEIVE = { from: 'receive', to: 'receive' } as const;

/**
 * When a receipt and its movements are written: now, and a late one always after the count it came
 * after, so a second count tells which rows were already in the drawer (audit BIL-9).
 */
export function writtenAt(session: SessionRow | null, late: boolean, now: Date): Date {
  const counted = late ? (session?.countedAt ?? null) : null;
  return counted !== null && counted >= now ? new Date(counted.getTime() + 1) : now;
}

/**
 * The device's result with the credit that is really there (audit BIL-4, BIL-5). It was worked out
 * with the credit the device asked for, which is what decided the change it gave; credit spent
 * elsewhere meanwhile, or too small for a minor unit of `currency`, only settles that much less,
 * and the change lines stay as given. `asked` and `held` are base minor units; the credit is the
 * last tender. `credit`: what is spent.
 */
export function withRealCredit(
  result: PaymentResult,
  asked: bigint,
  held: bigint,
  table: RateTable,
  currency: Currency,
): { result: PaymentResult; credit: bigint } {
  const line = result.tenders.at(-1);
  if (asked === 0n || !line) return { result, credit: 0n };
  const real = asked > held ? held : asked;
  const worth =
    real === asked
      ? line.invoiceEquivalent
      : toMinor(convert(table, table.base, currency, dec(real), RECEIVE));
  const cash = result.tenders.slice(0, -1);
  const used = worth > 0n;
  const gone = line.invoiceEquivalent - (used ? worth : 0n);
  return {
    credit: used ? real : 0n,
    result: {
      ...result,
      tenders: used
        ? [...cash, { ...line, minor: real, invoiceEquivalent: worth, baseEquivalent: real }]
        : cash,
      paid: result.paid - gone,
      applied: result.applied - gone,
      remainder: result.remainder + gone,
    },
  };
}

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
