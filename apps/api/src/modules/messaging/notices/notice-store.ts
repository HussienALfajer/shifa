// The notices members get (spec A-09 criteria 43, 56; slice A-09-04): written in the transaction of
// what happened, with a signal without content to whoever may act. A notice names nobody; the read
// (notices.service.ts) decides who sees it. Kept 30 days.
import { NOTICE_RULES } from '@shifa/contracts';
import { type NoticeKindKey, notice, type Tx } from '@shifa/db';
import { and, eq, gt, lt } from 'drizzle-orm';
import { tellNotices } from '../audience.ts';

const DAY = 86_400_000;

export interface NewNotice {
  tenantId: string;
  kind: NoticeKindKey;
  /** Null for the clinic's WhatsApp, which its owners hear of. */
  branchId: string | null;
  replyId?: string;
  /** What the patient booked, moved or cancelled online (A-11a-04). */
  appointmentId?: string;
  /** The one member it is for: a doctor's own verification (A-11a-04). */
  memberId?: string;
  at: Date;
  count?: number;
  soonestAt?: Date;
}

export async function addNotice(tx: Tx, of: NewNotice): Promise<void> {
  await tx.insert(notice).values(of);
  await tellNotices(tx, of);
}

/** The notice of a reply opened again takes the old one's place, unread by everyone. */
export async function ringAgain(tx: Tx, of: NewNotice & { replyId: string }): Promise<void> {
  await tx.delete(notice).where(eq(notice.replyId, of.replyId));
  await addNotice(tx, of);
}

/** Whether the clinic was told of `kind` after `since` (a phone not seen is told of once). */
export async function toldSince(tx: Tx, kind: NoticeKindKey, since: Date): Promise<boolean> {
  const [row] = await tx
    .select({ id: notice.id })
    .from(notice)
    .where(and(eq(notice.kind, kind), gt(notice.at, since)))
    .limit(1);
  return row !== undefined;
}

export const keptSince = (now: Date): Date => new Date(now.getTime() - NOTICE_RULES.keptDays * DAY);

/** Older notices go, and who read them with them. */
export async function forgetNotices(tx: Tx, now: Date): Promise<void> {
  await tx.delete(notice).where(lt(notice.at, keptSince(now)));
}
