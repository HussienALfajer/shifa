// When an account that somebody asked for at a reception may open (spec A-11b criteria 3, 69, 74; OD-296,
// ADR-0069; slice A-11b-04): on another number by an identity paper, or by a member's word alone (a
// sign-in, a deletion on the web). One that lost its number opens at once. One that has it may have
// its holder there, whether or not a phone has it open: its phones are told, it waits a day, and any
// use of it in that day says the holder has it, and refuses. After that a member's word opens or
// deletes nothing of it for four weeks; the phone itself and an identity paper still do.
import { patientAccount, patientSession, type Tx } from '@shifa/db';
import { and, eq, gt } from 'drizzle-orm';
import type { IdentityClaimRow } from '../identity/index.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** To open one at once: the person is at the reception. */
const AT_ONCE = 10 * MINUTE;
/** A day to wait, and one more to come back in. */
const HELD_FOR = 2 * DAY;
/** How long a refusal of its holder's stands against a member's word. */
const REFUSED_FOR = 28 * DAY;

export interface RecoveryWait {
  state: 'open' | 'waiting' | 'expired' | 'stopped';
  /** Null: at once. */
  opensAt: Date | null;
  until: Date;
}

/** The end of a wait that began `since`. */
export const heldUntil = (since: Date): Date => new Date(since.getTime() + HELD_FOR);

/**
 * Somebody asked for the account at `now`: its next use is written at once (`PatientSessions`) and
 * refuses them. Null once it opened: nobody waits any more.
 */
export const noteAsked = (tx: Tx, accountId: string, now: Date | null) =>
  tx.update(patientAccount).set({ askedAt: now }).where(eq(patientAccount.id, accountId));

/** Its holder has it: whoever asked in the last days is refused, and a member's word for a while. */
export const refuseAsked = (tx: Tx, accountId: string, now: Date) =>
  tx
    .update(patientAccount)
    .set({ refusedAt: now })
    .where(
      and(
        eq(patientAccount.id, accountId),
        gt(patientAccount.askedAt, new Date(now.getTime() - HELD_FOR)),
      ),
    );

/** How what was asked of `subjectId` at `decidedAt` stands at `now`; `by` a paper, or a member's word. */
export async function recoveryWait(
  tx: Tx,
  { decidedAt, subjectId }: Pick<IdentityClaimRow, 'decidedAt' | 'subjectId'>,
  now: Date,
  by: 'paper' | 'word' = 'paper',
): Promise<RecoveryWait> {
  if (decidedAt === null || subjectId === null) throw new Error('a claim nobody agreed to');
  const [account] = await tx
    .select({
      phone: patientAccount.phoneE164,
      askedAt: patientAccount.askedAt,
      refusedAt: patientAccount.refusedAt,
    })
    .from(patientAccount)
    .where(eq(patientAccount.id, subjectId));
  const { phone = null, askedAt = null, refusedAt = null } = account ?? {};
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
  const isRefused =
    refusedAt !== null && refusedAt.getTime() > (by === 'word' ? at - REFUSED_FOR : at);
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
