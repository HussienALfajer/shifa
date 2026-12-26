// A sign-in to an account that is there, on a number that a reception alone confirmed (spec A-11b
// criteria 1, 3; ADR-0069). A member's word opens nobody's files and takes nobody's number at once: the
// account's phones are told, it waits a day as a recovery does (OD-296), and any use of the account in
// that day says its holder has it, and refuses. The proof is not used meanwhile; it is kept as long.
import { patientSignIn, phoneProof, type SignInWaitsAs, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { IdentityAudit, ProofRow } from '../identity/index.ts';
import type { AccountRow } from './account-door.ts';
import type { PatientSessions } from './patient-sessions.ts';
import { heldUntil, recoveryWait } from './recovery-wait.ts';

export type SignInRow = typeof patientSignIn.$inferSelect;
export interface Waits {
  since: Date;
  /** The account it waits for. */
  account: string;
  as: SignInWaitsAs;
}

/** What it waits for; null when it does not. */
export const waitsOf = ({ waitsSince, waitsFor, waitsAs }: SignInRow): Waits | null =>
  waitsSince === null || waitsFor === null || waitsAs === null
    ? null
    : { since: waitsSince, account: waitsFor, as: waitsAs };

/** Until when it can open: a day to wait, and one to come back in. */
export const waitsUntil = ({ since }: Waits): Date => heldUntil(since);

/** The sign-in as it is now: another request of this device may have changed it. Under the number's lock. */
export async function signInNow(tx: Tx, proofId: string): Promise<SignInRow | undefined> {
  const [row] = await tx.select().from(patientSignIn).where(eq(patientSignIn.proofId, proofId));
  return row;
}

/** Whether somebody has the account: it names a person, or a device has it open. */
export async function mustWait(
  tx: Tx,
  sessions: PatientSessions,
  { proof, account, names }: { proof: ProofRow; account: AccountRow; names: boolean },
): Promise<boolean> {
  return proof.provenIn !== null && (names || (await sessions.isOpen(tx, account.id)));
}

/** Starts the wait, once. */
export async function startWait(
  tx: Tx,
  audit: IdentityAudit,
  of: { proof: ProofRow; account: AccountRow; as: SignInWaitsAs; now: Date; requestId: string },
): Promise<Waits> {
  const { proof, account, as, now } = of;
  const waits = { since: now, account: account.id, as };
  await tx
    .update(patientSignIn)
    .set({ waitsSince: now, waitsFor: account.id, waitsAs: as })
    .where(eq(patientSignIn.proofId, proof.id));
  // The sign-in goes with its proof, which is deleted a day after this.
  await tx
    .update(phoneProof)
    .set({ expiresAt: waitsUntil(waits) })
    .where(eq(phoneProof.id, proof.id));
  await audit.record(
    { event: 'auth.patient_sign_in_waits', data: { as } },
    { actorId: null, targetId: account.id, requestId: of.requestId },
    tx,
  );
  return waits;
}

/** How it stands; `expired` as well when the number is another account's by now, or nobody's. */
export async function waitStands(
  tx: Tx,
  waits: Waits,
  account: AccountRow | null,
  now: Date,
): Promise<{ state: 'open' | 'waiting' | 'expired' | 'stopped'; opensAt: Date | null }> {
  if (account?.id !== waits.account) return { state: 'expired', opensAt: null };
  const claim = { decidedAt: waits.since, subjectId: account.id };
  return recoveryWait(tx, claim, now, { always: true });
}
