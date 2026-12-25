// News for the patient app (spec A-11b criteria 17, 18, 28 to 30; slice A-11b-04), written in the
// transaction of what caused it and sent a moment later by the patient-app module's sender: codes and
// ids only, so nothing here can say what a paper is or whom a call was for.
import { type AppNewsKind, appNews, type Tx } from '@shifa/db';
import { and, eq } from 'drizzle-orm';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** How long a piece of news is worth sending. */
const WORTH: Readonly<Record<AppNewsKind, number>> = {
  turn: 5 * MINUTE,
  turn_near: 15 * MINUTE,
  turn_called: 5 * MINUTE,
  turn_over: 60 * MINUTE,
  turn_back: 60 * MINUTE,
  leave_now: 15 * MINUTE,
  paper_ready: 7 * DAY,
  access_changed: 7 * DAY,
  chart_phone_changed: 7 * DAY,
};

type Subject =
  | { appointmentId: string; ahead?: number }
  | { queueId: string }
  | { releaseId: string }
  | { linkId: string };

/** `accountId` null: every account that may see the subject when it is sent; `now`: when it is due. */
export async function addAppNews(
  tx: Tx,
  news: { tenantId: string; kind: AppNewsKind; accountId: string | null; now: Date } & Subject,
): Promise<void> {
  const { now, ...row } = news;
  await tx.insert(appNews).values({
    ...row,
    dueAt: now,
    expiresAt: new Date(now.getTime() + WORTH[row.kind]),
    createdAt: now,
  });
}

/** What waits of `kind` about the appointment is not said any more. */
export async function dropAppNews(tx: Tx, kind: AppNewsKind, appointmentId: string): Promise<void> {
  await tx
    .delete(appNews)
    .where(and(eq(appNews.kind, kind), eq(appNews.appointmentId, appointmentId)));
}
