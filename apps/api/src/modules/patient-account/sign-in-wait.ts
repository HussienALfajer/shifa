// A sign-in to an account that is there, on a number that a reception alone confirmed (spec A-11b
// criteria 1, 3; ADR-0069). A member's word opens nobody's files and takes nobody's number at once: the
// account's phones are told, it waits a day as a recovery does (OD-296), and any use of the account in
// that day says its holder has it, and refuses. The proof is not used meanwhile; it is kept as long. A
// person who was refused so, without WhatsApp, may still show a paper: the wait begins again by it.
import { patientSignIn, phoneProof, type SignInWaitsAs, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { IdentityAudit, IdentityClaimRow, ProofRow } from '../identity/index.ts';
import type { AccountRow } from './account-door.ts';
import type { PatientSessions } from './patient-sessions.ts';
import { beginAsking, heldUntil, type RecoveryWait, recoveryWait } from './recovery-wait.ts';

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

/**
 * The clinic whose reading of a paper a sign-in's wait began with. A claim is used up as its wait
 * begins; one that only agreed is about the wait to come, and says nothing of the one that stands.
 */
export const paperOf = (claim: IdentityClaimRow | null, account: AccountRow): string | null =>
  claim?.state === 'used' && claim.subjectId === account.id ? claim.decidedIn : null;

/**
 * Asks for the account since `now`, by the paper that the clinic `paperIn` read or by a member's word:
 * its next use is written at once, and the proof is kept for the wait. One that its holder refused a
 * short while ago is stopped before it begins.
 */
export async function askFor(
  tx: Tx,
  of: { proof: ProofRow; account: AccountRow; now: Date; paperIn?: string | null },
): Promise<RecoveryWait> {
  const { proof, account, now, paperIn = null } = of;
  const wait = await beginAsking(
    tx,
    { decidedAt: now, subjectId: account.id, decidedIn: paperIn },
    now,
  );
  // What asks goes with its proof, which is deleted a day after this.
  await tx.update(phoneProof).set({ expiresAt: wait.until }).where(eq(phoneProof.id, proof.id));
  return wait;
}

/** Starts the wait, or another by a paper after one that was refused. */
export async function startWait(
  tx: Tx,
  audit: IdentityAudit,
  of: {
    proof: ProofRow;
    claimId: string | null;
    account: AccountRow;
    paperIn: string | null;
    as: SignInWaitsAs;
    now: Date;
    requestId: string;
  },
): Promise<RecoveryWait> {
  const { proof, claimId, account, paperIn, as, now } = of;
  await tx
    .update(patientSignIn)
    .set({ waitsSince: now, waitsFor: account.id, waitsAs: as })
    .where(eq(patientSignIn.proofId, proof.id));
  const wait = await askFor(tx, { proof, account, now, paperIn });
  const state = wait.state === 'stopped' ? 'stopped' : 'waiting';
  const data = { as, state, clinicId: proof.provenIn, claimId } as const;
  await audit.record(
    { event: 'auth.patient_sign_in_waits', data },
    { actorId: null, targetId: account.id, requestId: of.requestId },
    tx,
  );
  return wait;
}

/** How it stands; `expired` as well when the number is another account's by now, or nobody's. */
export async function waitStands(
  tx: Tx,
  waits: Pick<Waits, 'since' | 'account'> & { paperIn?: string | null },
  account: AccountRow | null,
  now: Date,
): Promise<Pick<RecoveryWait, 'state' | 'opensAt'>> {
  if (account?.id !== waits.account) return { state: 'expired', opensAt: null };
  const { since, paperIn = null } = waits;
  return recoveryWait(tx, { decidedAt: since, subjectId: account.id, decidedIn: paperIn }, now);
}
