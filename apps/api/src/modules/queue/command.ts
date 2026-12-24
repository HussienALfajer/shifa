// The steps every queue write on an appointment shares (spec A-05 criteria 2, 23, 27; slices
// A-05-02 and A-05-03): lock the appointment, check the member's reach (403/404) and the session's
// device (403 `device_mismatch`; none bound: 403 `device_required`, OD-180), find the occurrence it acts in (the one its entry holds once it
// arrived: A-05-02 review N2), keep the command id (a repeat of the same move answers the state
// now; another move under it 409 `command_id_taken`); and the answer, the entry and its card as
// the member reads them now.
import { NotFoundException } from '@nestjs/common';
import type { QueueCommandRequest, QueueMoveResult } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  findAppointment,
  lockAppointment,
  type QueueActor,
} from '../appointments/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { assertDevice, assertManage, type QueueWriteKey, type Reach, type Who } from './access.ts';
import { buildBoard } from './board.ts';
import { branchZone, type DayOccurrence, loadDay, occurrenceOfRow } from './day.ts';
import {
  type Claim,
  type CommandKind,
  claimCommand,
  lockOccurrence,
  sessionDevice,
} from './queue-store.ts';

export interface Opened {
  row: AppointmentRow;
  reach: Reach;
  actor: QueueActor;
  zone: string;
  /** Today in the branch's zone (at `dayNow`). */
  today: string;
  /** The instant that decides the day: now, or an offline command's device time (A-05-09). */
  dayNow: Date;
  /** An offline command's bounded device time; null for one made now (A-10-03). */
  madeAt: Date | null;
  occurrence: DayOccurrence;
  /** `new`: the move is to be made; `replay`: answer the state only. */
  claim: Exclude<Claim, 'taken'>;
}

export async function openCommand(
  tx: Tx,
  who: Who,
  clock: Clock,
  id: string,
  body: QueueCommandRequest,
  kind: CommandKind,
  requestId: string,
  key: QueueWriteKey = 'queue.manage',
  /** An offline command's bounded device time: decides today (A-05-09); else now. */
  dayAt?: Date,
): Promise<Opened> {
  // The occurrence's row first, then the appointment's (A-05-04): «التالي» locks the occurrence
  // before the appointments it moves, so every queue write takes them in that order.
  // The reach is checked on the row first, so a member refused never holds a lock (review L3).
  const peek = await findAppointment(tx, id);
  if (!peek) throw new NotFoundException();
  await assertManage(tx, who, peek.branchId, peek.memberId, peek.patientId, key);
  const peekZone = await branchZone(tx, peek.branchId);
  const peeked = (await occurrenceOfRow(tx, who.scope.tenantId, peek, peekZone)).queueId;
  await lockOccurrence(tx, peeked);
  const row = await lockAppointment(tx, id);
  if (!row) throw new NotFoundException();
  const reach = await assertManage(tx, who, row.branchId, row.memberId, row.patientId, key);
  const device = await sessionDevice(tx, who.principal.sessionId);
  if (body.deviceId !== undefined && body.deviceId !== device?.id) {
    throw new ApiError(403, 'device_mismatch');
  }
  assertDevice(reach, row.memberId, device);
  const actor: QueueActor = {
    tenantId: who.scope.tenantId,
    userId: who.scope.userId,
    deviceId: device?.id ?? null,
    deviceTime: new Date(body.deviceTime),
    requestId,
    at: clock.now(),
  };
  const zone = await branchZone(tx, row.branchId);
  const occurrence = await occurrenceOfRow(tx, who.scope.tenantId, row, zone);
  // Moved to another occurrence (rescheduled) between the peek and the lock: lock that one too
  // (review N7); its writes then run under the right occurrence's lock.
  if (occurrence.queueId !== peeked) await lockOccurrence(tx, occurrence.queueId);
  const claim = await claimCommand(tx, actor, body.commandId, kind, row.id);
  if (claim === 'taken') throw new ApiError(409, 'command_id_taken');
  const dayNow = dayAt ?? actor.at;
  return {
    row,
    reach,
    actor,
    zone,
    today: todayIn(zone, { now: () => dayNow }),
    dayNow,
    madeAt: dayAt ?? null,
    occurrence,
    claim,
  };
}

/**
 * The entry and its occurrence's card as the member reads them now: within their reach ("my
 * patients only" applies; A-05-02 review M1), on the occurrence's own day (a replay after
 * midnight answers too; review B3).
 */
export async function answerOf(
  tx: Tx,
  tenantId: string,
  reach: Reach,
  row: AppointmentRow,
  o: DayOccurrence,
  now: Date,
): Promise<QueueMoveResult> {
  const day = await loadDay(tx, tenantId, row.branchId, reach, now, row.memberId, o.date);
  const board = await buildBoard(tx, day);
  const entry = board.entries.get(row.id);
  const card = board.cards.get(o.queueId);
  if (!entry || !card) throw new Error('queue answer not built');
  await reach.extras?.(tx, board.entries);
  return { entry, card };
}
