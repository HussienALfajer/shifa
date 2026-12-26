// When an account that reception agreed to may open on another number (spec A-11b criteria 3, 74; OD-296;
// slice A-11b-04). One that lost its number, or that no phone has open, opens at once. One that is
// still open somewhere may have its holder there: its phones are told, it waits a day, and any use
// of it in that day says the holder has it, and refuses.
import { patientAccount, patientSession, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { IdentityClaimRow } from '../identity/index.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** To open one at once: the person is at the reception. */
const AT_ONCE = 10 * MINUTE;

export interface RecoveryWait {
  state: 'open' | 'waiting' | 'expired' | 'stopped';
  /** Null: at once. */
  opensAt: Date | null;
  until: Date;
}

/** The end of a wait that began `since`: a day, and one more to come back in. */
export const heldUntil = (since: Date): Date => new Date(since.getTime() + 2 * DAY);

/**
 * How an agreed claim on `subjectId` stands at `now`. `always`: it waits though no phone has the
 * account open (a sign-in that reception alone let through, ADR-0069).
 */
export async function recoveryWait(
  tx: Tx,
  { decidedAt, subjectId }: Pick<IdentityClaimRow, 'decidedAt' | 'subjectId'>,
  now: Date,
  { always = false } = {},
): Promise<RecoveryWait> {
  if (decidedAt === null || subjectId === null) throw new Error('a claim nobody agreed to');
  const [account] = await tx
    .select({ phone: patientAccount.phoneE164 })
    .from(patientAccount)
    .where(eq(patientAccount.id, subjectId));
  const all = await tx.select().from(patientSession).where(eq(patientSession.accountId, subjectId));
  // One that had ended by then says nothing of the time after.
  const sessions = all.filter((s) => s.endedAt === null || s.endedAt > decidedAt);
  const held =
    typeof account?.phone === 'string' &&
    (always || sessions.some((s) => s.createdAt <= decidedAt && s.expiresAt > decidedAt));
  const at = decidedAt.getTime();
  const opensAt = held ? new Date(at + DAY) : null;
  const until = held ? heldUntil(decidedAt) : new Date(at + AT_ONCE);
  // A use is written once an hour: the last one written may stand for one just after the decision.
  const since = held ? at - HOUR : at;
  const state = sessions.some((s) => s.lastUsedAt.getTime() > since)
    ? 'stopped'
    : until <= now
      ? 'expired'
      : opensAt !== null && opensAt > now
        ? 'waiting'
        : 'open';
  return { state, opensAt, until };
}
