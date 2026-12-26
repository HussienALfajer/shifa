// When an account that somebody asked for at a reception may open (spec A-11b criteria 3, 69, 74; OD-296,
// ADR-0069; slice A-11b-04): by an identity paper, on another number or on its own, or by a member's
// word alone (a sign-in, a deletion on the web). One that lost its number opens at once. One that has it
// may have its holder there, whether or not a phone has it open: its phones are told, it waits a day,
// and any use of it in that day says the holder has it, and refuses. After that a member's word opens or
// deletes nothing of it for four weeks, nor does a paper read in a clinic whose reading was refused; the
// phone itself still does, and a paper that another clinic reads.
import { patientAccount, patientSession, type Tx } from '@shifa/db';
import { and, eq, gt } from 'drizzle-orm';
import { clinicsThatAgreed } from '../identity/index.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** To open one at once: the person is at the reception. */
const AT_ONCE = 10 * MINUTE;
/** A day to wait, and one more to come back in. */
const HELD_FOR = 2 * DAY;
/** How long a refusal of its holder's stands. */
const REFUSED_FOR = 28 * DAY;

export interface RecoveryWait {
  state: 'open' | 'waiting' | 'expired' | 'stopped';
  /** Null: at once. */
  opensAt: Date | null;
  until: Date;
}
/** Who agreed, when, and to whose account. */
export interface AskedOnce {
  decidedAt: Date | null;
  subjectId: string | null;
  /** The clinic that read a paper; null for a member's word alone. */
  decidedIn: string | null;
}

/** The end of a wait that began `since`. */
export const heldUntil = (since: Date): Date => new Date(since.getTime() + HELD_FOR);

/**
 * Somebody asked for the account at `now`: its next use is written at once (`PatientSessions`) and
 * refuses them. Null once it opened: nobody waits any more.
 */
export const noteAsked = (tx: Tx, accountId: string, now: Date | null) =>
  tx.update(patientAccount).set({ askedAt: now }).where(eq(patientAccount.id, accountId));

/** Its holder has it: whoever asked in the last days is refused, and the same way for a while. */
export async function refuseAsked(tx: Tx, accountId: string, now: Date): Promise<void> {
  const since = new Date(now.getTime() - HELD_FOR);
  const [asked] = await tx
    .select({ refusedAt: patientAccount.refusedAt, refusedIn: patientAccount.refusedIn })
    .from(patientAccount)
    .where(and(eq(patientAccount.id, accountId), gt(patientAccount.askedAt, since)))
    .for('update');
  if (!asked) return;
  const { refusedAt } = asked;
  const before =
    refusedAt !== null && refusedAt.getTime() > now.getTime() - REFUSED_FOR ? asked.refusedIn : [];
  const refusedIn = [...new Set([...before, ...(await clinicsThatAgreed(tx, accountId, since))])];
  await tx
    .update(patientAccount)
    .set({ refusedAt: now, refusedIn })
    .where(eq(patientAccount.id, accountId));
}

/**
 * Notes that `asked` began now, and how it stands. One that a refusal stops before it begins waits for
 * nothing: the holder's next use refuses nothing new.
 */
export async function beginAsking(tx: Tx, asked: AskedOnce, now: Date): Promise<RecoveryWait> {
  const { subjectId } = asked;
  if (subjectId === null) throw new Error('a claim nobody agreed to');
  const [before] = await tx
    .select({ askedAt: patientAccount.askedAt })
    .from(patientAccount)
    .where(eq(patientAccount.id, subjectId))
    .for('update');
  await noteAsked(tx, subjectId, now);
  const wait = await recoveryWait(tx, asked, now);
  if (wait.state === 'stopped') await noteAsked(tx, subjectId, before?.askedAt ?? null);
  return wait;
}

/** How what was asked of `subjectId` at `decidedAt` stands at `now`. */
export async function recoveryWait(
  tx: Tx,
  { decidedAt, subjectId, decidedIn }: AskedOnce,
  now: Date,
): Promise<RecoveryWait> {
  if (decidedAt === null || subjectId === null) throw new Error('a claim nobody agreed to');
  const [account] = await tx
    .select({
      phone: patientAccount.phoneE164,
      askedAt: patientAccount.askedAt,
      refusedAt: patientAccount.refusedAt,
      refusedIn: patientAccount.refusedIn,
    })
    .from(patientAccount)
    .where(eq(patientAccount.id, subjectId));
  const { phone = null, askedAt = null, refusedAt = null, refusedIn = [] } = account ?? {};
  const at = decidedAt.getTime();
  const held = phone !== null;
  const opensAt = held ? new Date(at + DAY) : null;
  const until = held ? heldUntil(decidedAt) : new Date(at + AT_ONCE);
  // A use is written once an hour. Were it not noted that somebody asks, the last one written might
  // stand for one just after.
  const isNoted = !held || (askedAt !== null && askedAt >= decidedAt);
  const since = isNoted ? at : at - HOUR;
  const sessions = await tx
    .select()
    .from(patientSession)
    .where(eq(patientSession.accountId, subjectId));
  // One that had ended by then says nothing of the time after.
  const isUsed = sessions.some(
    (s) => (s.endedAt === null || s.endedAt > decidedAt) && s.lastUsedAt.getTime() > since,
  );
  // Nobody holds one without a number: what was refused before that is over.
  const stands = held && (decidedIn === null || refusedIn.includes(decidedIn));
  const isRefused = refusedAt !== null && refusedAt.getTime() > (stands ? at - REFUSED_FOR : at);
  const state =
    isUsed || isRefused
      ? 'stopped'
      : until <= now
        ? 'expired'
        : opensAt !== null && opensAt > now
          ? 'waiting'
          : 'open';
  return { state, opensAt, until };
}
