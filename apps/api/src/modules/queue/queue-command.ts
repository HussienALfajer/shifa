// The steps every queue write addressed by its queue id shares (spec A-05 criteria 9–12, 23, 27;
// slice A-05-04: «التالي», recall, the undo, the delay, the room for the day): find the occurrence
// (its row once written in, else the session's branch's day; 404 otherwise), check the member's
// reach (403 without the permission in its branch, `branch_not_held` when held in another; a
// doctor's another doctor's queue 404, OD-155) and the session's device (403 `device_mismatch`;
// none bound: 403 `device_required`, OD-180),
// lock the occurrence's row, and keep the command id (a repeat answers the state now; another
// move under it 409 `command_id_taken`). The answer: the occurrence's card as the member reads it.
import { NotFoundException } from '@nestjs/common';
import type { QueueCard, QueueCommandRequest, QueueEntry } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { occurrencesById, type QueueActor } from '../appointments/index.ts';
import { branchDoctors, scheduleBranchesOf, todayIn } from '../scheduling/index.ts';
import { assertDevice, assertManage, type QueueWriteKey, type Reach, type Who } from './access.ts';
import { buildBoard } from './board.ts';
import { branchZone, type DayOccurrence, loadDay, occurrencesOn } from './day.ts';
import {
  type Claim,
  type CommandKind,
  claimCommand,
  lockOccurrence,
  sessionDevice,
} from './queue-store.ts';

export interface QueueOpened {
  occurrence: DayOccurrence;
  reach: Reach;
  actor: QueueActor;
  /** Today in the branch's zone (now, or an offline command's device time: A-05-09). */
  today: string;
  /** An offline command's bounded device time; null for one made now (A-10-03). */
  madeAt: Date | null;
  claim: Exclude<Claim, 'taken'>;
}

/** The occurrence a queue id names, or null: its row once written in, else today's in `branchId`. */
export async function findOccurrence(
  tx: Tx,
  tenantId: string,
  queueId: string,
  fallbackBranch: string | null,
  now: Date,
): Promise<DayOccurrence | null> {
  const stored = (await occurrencesById(tx, [queueId])).get(queueId);
  if (stored) {
    const branchId = stored.branchId;
    const zone = await branchZone(tx, branchId);
    const list = await occurrencesOn(
      tx,
      tenantId,
      stored.memberId,
      branchId,
      zone,
      stored.queueDate,
    );
    return (
      list.find((o) => o.queueId === queueId) ?? {
        queueId,
        memberId: stored.memberId,
        branchId,
        date: stored.queueDate,
        shiftStart: stored.shiftStart,
        start: stored.startsAt,
        end: stored.endsAt,
        mode: 'slot',
        capacity: null,
        hours: [],
      }
    );
  }
  // Not written in yet (a delay or room before anyone arrived): today's occurrences of the
  // session's branch first, then of every branch with a schedule (review N1).
  const branches = [
    ...new Set([
      ...(fallbackBranch ? [fallbackBranch] : []),
      ...(await scheduleBranchesOf(tx, null)),
    ]),
  ];
  for (const branchId of branches) {
    const zone = await branchZone(tx, branchId);
    const today = todayIn(zone, { now: () => now });
    for (const d of await branchDoctors(tx, branchId)) {
      const list = await occurrencesOn(tx, tenantId, d.memberId, branchId, zone, today);
      const found = list.find((o) => o.queueId === queueId);
      if (found) return found;
    }
  }
  return null;
}

export async function openQueue(
  tx: Tx,
  who: Who,
  clock: Clock,
  queueId: string,
  body: QueueCommandRequest,
  kind: CommandKind,
  key: QueueWriteKey,
  requestId: string,
  /** The command's target when it is not the queue (the undo: the call). */
  target: string = queueId,
  /** An offline command's bounded device time: decides today (A-05-09); else now. */
  dayAt?: Date,
): Promise<QueueOpened> {
  const now = clock.now();
  const occurrence = await findOccurrence(
    tx,
    who.scope.tenantId,
    queueId,
    who.scope.branchId,
    dayAt ?? now,
  );
  if (!occurrence) throw new NotFoundException();
  const reach = await assertManage(tx, who, occurrence.branchId, occurrence.memberId, null, key);
  const device = await sessionDevice(tx, who.principal.sessionId);
  if (body.deviceId !== undefined && body.deviceId !== device?.id) {
    throw new ApiError(403, 'device_mismatch');
  }
  assertDevice(reach, occurrence.memberId, device);
  await lockOccurrence(tx, queueId);
  const actor: QueueActor = {
    tenantId: who.scope.tenantId,
    userId: who.scope.userId,
    deviceId: device?.id ?? null,
    deviceTime: new Date(body.deviceTime),
    requestId,
    at: now,
  };
  const zone = await branchZone(tx, occurrence.branchId);
  const claim = await claimCommand(tx, actor, body.commandId, kind, target);
  if (claim === 'taken') throw new ApiError(409, 'command_id_taken');
  const dayNow = dayAt ?? now;
  const today = todayIn(zone, { now: () => dayNow });
  return { occurrence, reach, actor, today, madeAt: dayAt ?? null, claim };
}

/** The occurrence's card, and its entries, as the member reads them now. */
export async function cardAnswer(
  tx: Tx,
  tenantId: string,
  reach: Reach,
  o: DayOccurrence,
  now: Date,
): Promise<{ card: QueueCard; entries: ReadonlyMap<string, QueueEntry> }> {
  const day = await loadDay(tx, tenantId, o.branchId, reach, now, o.memberId, o.date);
  const board = await buildBoard(tx, day);
  const card = board.cards.get(o.queueId);
  if (!card) throw new NotFoundException();
  await reach.extras?.(tx, board.entries);
  return { card, entries: board.entries };
}
