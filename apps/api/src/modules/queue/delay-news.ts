// Whom a doctor's delay concerns (spec A-09 criteria 7, 47, 54; SCH-25; slice A-09-03): the booked
// and confirmed of the shift who have not arrived. What they are told, and how, is messaging's; the
// queue names the people, the shift's earlier delays and the member's right to send.
import type { DelayTold } from '@shifa/contracts';
import { queueDelay, type Tx } from '@shifa/db';
import { desc, eq } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { isWaiting } from '../appointments/index.ts';
import { type DelayOf, delayBegan, endDelays, tellCleared, tellDelay } from '../messaging/index.ts';
import type { Reach, Who } from './access.ts';
import { type DayOccurrence, loadDay } from './day.ts';

/** Whether the member may tell patients in this branch (`messages.send`). */
export const maySendIn = (who: Who, branchId: string): boolean =>
  who.permissions.rolesGranting(who.principal, 'messages.send', branchId).here.length > 0;

/** 403 for a delay that is to be told by someone who may not send. */
export function assertMaySend(who: Who, branchId: string): void {
  if (!maySendIn(who, branchId)) throw new ApiError(403, 'forbidden');
}

/** The shift's delays since one was last cleared, newest first. */
async function standingDelays(tx: Tx, queueId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: queueDelay.id, kind: queueDelay.kind })
    .from(queueDelay)
    .where(eq(queueDelay.queueId, queueId))
    .orderBy(desc(queueDelay.at));
  const cleared = rows.findIndex((r) => r.kind === 'cleared');
  return (cleared === -1 ? rows : rows.slice(0, cleared)).map((r) => r.id);
}

/** The people of the shift and its earlier delays, read before a new one is written. */
export async function delayOfShift(
  tx: Tx,
  of: { tenantId: string; reach: Reach; occurrence: DayOccurrence; minutes: number; now: Date },
): Promise<DelayOf> {
  const { tenantId, reach, occurrence: o, minutes, now } = of;
  const day = await loadDay(tx, tenantId, o.branchId, reach, now, o.memberId, o.date);
  return {
    tenantId,
    branchId: o.branchId,
    zone: day.zone,
    people: day.rows.filter(
      (r) =>
        day.queueOf.get(r.id) === o.queueId &&
        r.source !== 'walk_in' &&
        !isWaiting(r) &&
        (r.status === 'booked' || r.status === 'confirmed'),
    ),
    minutes,
    earlier: await standingDelays(tx, o.queueId),
    now,
  };
}

/**
 * After a delay was recorded or cleared: whatever earlier ones still had waiting is over, told or
 * not, and with `notify` the people hear of the new state. What `notify` began, or null.
 */
export async function newsOfDelay(
  tx: Tx,
  shift: DelayOf,
  of: { delayId: string; kind: 'minutes' | 'started' | 'cleared'; notify: boolean },
): Promise<DelayTold | null> {
  await endDelays(tx, shift.earlier, shift.now);
  if (!of.notify) return null;
  const told =
    of.kind === 'cleared'
      ? await tellCleared(tx, shift, of.delayId)
      : await tellDelay(tx, shift, of.delayId);
  return told ? delayBegan(tx, of.delayId) : null;
}
