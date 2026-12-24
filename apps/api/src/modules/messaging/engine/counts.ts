// The numbers of the owner's page and the super admin's (spec A-09 criteria 14, 31; slice A-09-03):
// integers only. "Waiting" is what should have left by now; a reminder of next week waits for its
// own hour and is counted under its event alone.
import { message, messageAttempt, messagingDaily, type Tx } from '@shifa/db';
import { and, asc, count, eq, gt, gte, lte } from 'drizzle-orm';
import { damascusDay } from '../../usage/index.ts';
import { HOURLY_CAP, PHONE_CAP } from './timing.ts';

const HOUR = 3_600_000;

/** When each message of the last hour left the clinic's number. */
export async function sentLastHour(tx: Tx, now: Date): Promise<Date[]> {
  const rows = await tx
    .select({ at: messageAttempt.startedAt })
    .from(messageAttempt)
    .where(
      and(
        eq(messageAttempt.channel, 'whatsapp'),
        gt(messageAttempt.startedAt, new Date(now.getTime() - HOUR)),
      ),
    )
    .orderBy(asc(messageAttempt.startedAt));
  return rows.map((r) => r.at);
}

/** The phones that had all the messages one phone gets in an hour. */
export async function fullPhones(tx: Tx, now: Date): Promise<ReadonlySet<string | null>> {
  const rows = await tx
    .select({ phone: messageAttempt.phoneE164 })
    .from(messageAttempt)
    .where(
      and(
        eq(messageAttempt.channel, 'whatsapp'),
        gt(messageAttempt.startedAt, new Date(now.getTime() - HOUR)),
      ),
    )
    .groupBy(messageAttempt.phoneE164)
    .having(gte(count(), PHONE_CAP));
  return new Set(rows.map((r) => r.phone));
}

export async function sendingCounts(
  tx: Tx,
  now: Date,
): Promise<{ sentToday: number; roomThisHour: number; waiting: number }> {
  const [day] = await tx
    .select({ sent: messagingDaily.sent })
    .from(messagingDaily)
    .where(eq(messagingDaily.day, damascusDay(now)));
  const [due] = await tx
    .select({ n: count() })
    .from(message)
    .where(and(eq(message.state, 'waiting'), lte(message.dueAt, now)));
  return {
    sentToday: day?.sent ?? 0,
    roomThisHour: Math.max(0, HOURLY_CAP - (await sentLastHour(tx, now)).length),
    waiting: due?.n ?? 0,
  };
}
