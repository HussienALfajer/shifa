// What stands between a proven number and its account (spec A-11a criteria 52, 65; A-11b criteria 6, 51,
// 74), for the sign-in and for the deletion on the web: one opening of a number at a time, the birth
// year of whom the account names, its wrong answers, and the number leaving the account.
import { PATIENT_RULES } from '@shifa/contracts';
import { patientAccount, patientPerson, phoneProof, type Tx } from '@shifa/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { PatientReach } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import type { IdentityAudit, IdentityClaimRow, ProofRow } from '../identity/index.ts';
import { usableUntil } from '../identity/index.ts';
import type { PatientSessions } from './patient-sessions.ts';

const MINUTE = 60_000;
/** An identity paper that agreed opens the account this long after, however old the proof is. */
const AGREED_MINUTES = 10;

export type AccountRow = typeof patientAccount.$inferSelect;
export interface Asked {
  of: 'holder' | 'family';
  matches: (year: number) => boolean;
}

/**
 * 409 `phone_unproven` for a phone that a clinic's reception confirmed: a new number and a consent code
 * reach every clinic, and need the phone's own proof of the number first (ADR-0069).
 */
export function assertPhoneProven({ provenIn }: Pick<PatientReach, 'provenIn'>): void {
  if (provenIn !== null) throw new ApiError(409, 'phone_unproven');
}

/** One opening, move or deletion of a number at a time, until the transaction ends. */
export const lockNumber = (tx: Tx, phoneE164: string) =>
  tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended('shifa.patient:' || ${phoneE164}, 0))`,
  );

/** Uses the proof up; false when it was used already. */
export async function useProof(tx: Tx, proof: ProofRow, now: Date): Promise<boolean> {
  const used = await tx
    .update(phoneProof)
    .set({ usedAt: now })
    .where(and(eq(phoneProof.id, proof.id), isNull(phoneProof.usedAt)))
    .returning({ id: phoneProof.id });
  return used.length > 0;
}

/** The number's account, held until the transaction ends. */
export async function accountOfNumber(tx: Tx, phoneE164: string): Promise<AccountRow | null> {
  await lockNumber(tx, phoneE164);
  const [row] = await tx
    .select()
    .from(patientAccount)
    .where(eq(patientAccount.phoneE164, phoneE164))
    .for('update');
  return row ?? null;
}

/** Its 14 days are over: nobody opens it again, whether or not it was erased already. */
export const isErased = (account: { deletesOn: Date | null }, now: Date): boolean =>
  account.deletesOn !== null && account.deletesOn <= now;

/**
 * Whose birth year opens the account: its holder's, else anyone's it books for; null for an account
 * that names nobody yet. Of someone given by their age, the year before the estimate is right too.
 */
export async function askedOf(tx: Tx, accountId: string): Promise<Asked | null> {
  const persons = await tx
    .select({
      relation: patientPerson.relation,
      birthDate: patientPerson.birthDate,
      estimated: patientPerson.birthDateEstimated,
    })
    .from(patientPerson)
    .where(eq(patientPerson.accountId, accountId));
  if (persons.length === 0) return null;
  const holder = persons.filter((p) => p.relation === 'self');
  const years = (holder.length > 0 ? holder : persons).flatMap((p) => {
    const year = Number(p.birthDate.slice(0, 4));
    return p.estimated ? [year, year - 1] : [year];
  });
  return {
    of: holder.length > 0 ? 'holder' : 'family',
    matches: (year) => years.includes(year),
  };
}

/** Whether `year` opens the account now; after three wrong ones none does. */
export const isRightYear = (account: AccountRow, asked: Asked, year: number): boolean =>
  account.yearMisses < PATIENT_RULES.yearTries && asked.matches(year);

/** One more wrong year; the tries left. */
export async function missedYear(
  tx: Tx,
  audit: IdentityAudit,
  account: AccountRow,
  requestId: string,
): Promise<number> {
  if (account.yearMisses >= PATIENT_RULES.yearTries) return 0;
  await tx
    .update(patientAccount)
    .set({ yearMisses: account.yearMisses + 1 })
    .where(eq(patientAccount.id, account.id));
  await audit.record(
    { event: 'auth.patient_year_wrong' },
    { actorId: null, targetId: account.id, requestId },
    tx,
  );
  return PATIENT_RULES.yearTries - account.yearMisses - 1;
}

export async function forgetMisses(tx: Tx, account: AccountRow): Promise<void> {
  if (account.yearMisses === 0) return;
  await tx.update(patientAccount).set({ yearMisses: 0 }).where(eq(patientAccount.id, account.id));
}

/** The account loses the number and every device it was open on; what it holds stays its own. */
export async function loseNumber(
  tx: Tx,
  sessions: PatientSessions,
  accountId: string,
  now: Date,
): Promise<void> {
  await sessions.endAll(tx, accountId);
  await tx
    .update(patientAccount)
    .set({ phoneE164: null, retiredAt: now })
    .where(eq(patientAccount.id, accountId));
}

/** Until when a verified proof goes on: its own minutes, or those of an identity claim after it. */
export function goesOnUntil(proof: ProofRow, claim: IdentityClaimRow | null): Date {
  const own = usableUntil(proof);
  const claimed =
    claim?.state === 'waiting'
      ? claim.expiresAt
      : claim?.state === 'agreed' && claim.decidedAt !== null
        ? new Date(claim.decidedAt.getTime() + AGREED_MINUTES * MINUTE)
        : own;
  return claimed > own ? claimed : own;
}
