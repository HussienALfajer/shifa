// The queue's moves of slice A-05-02 (spec A-05 criteria 2–4, 7, 13, 23, 27, 30, 36): «حضر»
// (booked/confirmed → waiting with a ticket number; no-show → waiting, the undo), «لم يحضر» by
// hand, and the automatic no-show an hour after an occurrence ends. A move locks the appointment,
// checks the member's reach (403/404), the session's device (403 `device_mismatch`), keeps the
// command id (a repeat answers the state now; another move under it 409 `command_id_taken`), then
// the move table (409 `invalid_transition` with the status) and the day (409 `not_today`,
// `outside_arrival_window`), and writes the occurrence's version, the entry, the appointment's
// status with one history row (device and its time) and one audit row (ids, numbers and keys).
// The automatic no-show runs in the queue's reads (a scope the guard issued; ADR-0043 leaves no
// process-wide tenant access): idempotent, each row locked and checked again, safe across API
// instances.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { QueueCommandRequest, QueueMoveResult } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  dayRefusal,
  lateMinutes,
  lockAppointment,
  occurrenceOfAppointment,
  type QueueActor,
  queueRefusal,
  queueTarget,
  takeNumber,
  writeQueueStatus,
} from '../appointments/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { assertManage, type Reach, type Who } from './access.ts';
import { buildBoard } from './board.ts';
import { branchZone, type DayOccurrence, loadDay, withQueueId } from './day.ts';
import {
  bumpOccurrence,
  claimCommand,
  sessionDevice,
  writeArrival,
  writeNoShow,
} from './queue-store.ts';
import { dueNoShows, lockDue } from './sweep.ts';

type Move = 'arrive' | 'no_show';

@Injectable()
export class QueueMovesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  arrive(who: Who, id: string, body: QueueCommandRequest, requestId: string) {
    return this.#move(who, id, 'arrive', body, requestId);
  }

  noShow(who: Who, id: string, body: QueueCommandRequest, requestId: string) {
    return this.#move(who, id, 'no_show', body, requestId);
  }

  /** The automatic no-show of the branch's due bookings (criterion 4); not in a support read. */
  async sweep(who: Who, branchId: string, requestId: string): Promise<void> {
    if (who.principal.support) return;
    // Only where the member reads the queue: the read itself answers 404 elsewhere.
    const { here } = who.permissions.rolesGranting(who.principal, 'queue.view', branchId);
    if (here.length === 0) return;
    await this.tenants.run(who.scope, async (tx) => {
      const zone = await branchZone(tx, branchId);
      const now = this.clock.now();
      const actor: QueueActor = {
        tenantId: who.scope.tenantId,
        userId: null,
        deviceId: null,
        deviceTime: null,
        requestId,
        at: now,
      };
      for (const due of await dueNoShows(tx, who.scope.tenantId, branchId, zone, now)) {
        const row = await lockDue(tx, due.id);
        if (row?.status !== 'booked' && row?.status !== 'confirmed') continue;
        await this.#write(tx, actor, row, 'no_show', due.occurrence);
      }
    });
  }

  async #move(
    who: Who,
    id: string,
    move: Move,
    body: QueueCommandRequest,
    requestId: string,
  ): Promise<QueueMoveResult> {
    return this.tenants.run(who.scope, async (tx) => {
      const row = await lockAppointment(tx, id);
      if (!row) throw new NotFoundException();
      const reach = await assertManage(tx, who, row.branchId, row.memberId, row.patientId);
      const device = await sessionDevice(tx, who.principal.sessionId);
      if (body.deviceId !== undefined && body.deviceId !== device?.id) {
        throw new ApiError(403, 'device_mismatch');
      }
      const now = this.clock.now();
      const actor: QueueActor = {
        tenantId: who.scope.tenantId,
        userId: who.scope.userId,
        deviceId: device?.id ?? null,
        deviceTime: new Date(body.deviceTime),
        requestId,
        at: now,
      };
      const zone = await branchZone(tx, row.branchId);
      const occurrence = withQueueId(
        who.scope.tenantId,
        row.memberId,
        row.branchId,
        await occurrenceOfAppointment(tx, row, zone),
      );
      const claim = await claimCommand(tx, actor, body.commandId, move, row.id);
      if (claim === 'taken') throw new ApiError(409, 'command_id_taken');
      if (claim === 'new') {
        if (queueRefusal(row.status, move) !== null) throw ApiError.invalidTransition(row.status);
        const refusal = dayRefusal({
          status: row.status,
          action: move,
          occurrenceDate: occurrence.date,
          today: todayIn(zone, this.clock),
          end: occurrence.end,
          now,
        });
        if (refusal) throw new ApiError(409, refusal);
        await this.#write(tx, actor, row, move, occurrence);
      }
      return this.#answer(tx, who.scope.tenantId, reach, row, occurrence);
    });
  }

  /** The move written: version, entry, status, history and audit. */
  async #write(
    tx: Tx,
    actor: QueueActor,
    row: AppointmentRow,
    move: Move,
    o: DayOccurrence,
  ): Promise<void> {
    await bumpOccurrence(tx, actor.tenantId, o);
    if (move === 'no_show') {
      await writeNoShow(tx, actor, row.id, o.queueId);
      await writeQueueStatus(tx, actor, row.id, {
        status: queueTarget(row.status, move),
        kind: 'no_show',
        event: 'queue.no_show',
        data: { by: actor.userId === null ? 'system' : 'manual' },
      });
      return;
    }
    const ticket =
      row.queueNumber ??
      (await takeNumber(tx, actor.tenantId, row.memberId, row.branchId, o.date, o.shiftStart));
    await writeArrival(tx, actor, row.id, o.queueId, ticket);
    const undo = row.status === 'no_show';
    const late = row.queueNumber === null ? lateMinutes(row.startsAt, actor.at) : null;
    await writeQueueStatus(tx, actor, row.id, {
      status: queueTarget(row.status, move),
      kind: undo ? 'no_show_undone' : 'arrived',
      event: undo ? 'queue.no_show_undone' : 'queue.arrived',
      data: { ticketNumber: ticket, ...(late === null ? {} : { lateMinutes: late }) },
    });
  }

  /**
   * The entry and its occurrence's card as the member reads them now: within their reach ("my
   * patients only" applies; review M1), on the occurrence's own day (a replay after midnight
   * answers too; review B3).
   */
  async #answer(
    tx: Tx,
    tenantId: string,
    reach: Reach,
    row: AppointmentRow,
    o: DayOccurrence,
  ): Promise<QueueMoveResult> {
    const day = await loadDay(
      tx,
      tenantId,
      row.branchId,
      reach,
      this.clock.now(),
      row.memberId,
      o.date,
    );
    const board = await buildBoard(tx, day);
    const entry = board.entries.get(row.id);
    const card = board.cards.get(o.queueId);
    if (!entry || !card) throw new Error('queue answer not built');
    return { entry, card };
  }
}
