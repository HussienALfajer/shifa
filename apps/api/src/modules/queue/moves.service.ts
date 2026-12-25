// The queue's moves of slice A-05-02 (spec A-05 criteria 2–4, 7, 13, 23, 27, 30, 36): «حضر»
// (booked/confirmed → waiting with a ticket number; no-show → waiting, the undo), «لم يحضر» by
// hand, and the automatic no-show an hour after an occurrence ends. A move opens as every queue
// write does (command.ts: reach 403/404, device 403 `device_mismatch`, the command id kept), then
// the move table (409 `invalid_transition` with the status) and the day (409 `not_today`,
// `outside_arrival_window`), and writes the occurrence's version, the entry, the appointment's
// status with one history row (device and its time) and one audit row (ids, numbers and keys).
// An arrival fixes its place (A-05-03): a queue number that passed while the patient was absent
// enters right after the next waiting patient (OD-172).
// The automatic no-show runs in the queue's reads (a scope the guard issued; ADR-0043 leaves no
// process-wide tenant access): idempotent, each row locked and checked again, safe across API
// instances.
import { Inject, Injectable } from '@nestjs/common';
import type { QueueArriveResult, QueueCommandRequest, QueueMoveResult } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  arrivalPlace,
  dayRefusal,
  isWaiting,
  lateMinutes,
  occurrenceItems,
  type QueueActor,
  queueRefusal,
  queueTarget,
  takeNumber,
  type WalkInRule,
  writeQueueStatus,
} from '../appointments/index.ts';
import { TicketLinks } from '../identity/index.ts';
import type { Who } from './access.ts';
import { answerOf, openCommand } from './command.ts';
import { branchZone, type DayOccurrence } from './day.ts';
import { bumpOccurrence, lockOccurrence, writeArrival, writeNoShow } from './queue-store.ts';
import { dueNoShows, lockDue } from './sweep.ts';
import { buildTicket, mintTicket } from './tickets.ts';

type Move = 'arrive' | 'no_show';

/**
 * The place an arriving booking keeps: after the next waiting patient when its queue number
 * passed while it was absent (a higher number already called), else its own (OD-172).
 */
export async function placeOnArrival(
  tx: Tx,
  row: AppointmentRow,
  o: DayOccurrence,
  rule: WalkInRule,
  ticket: number,
  at: Date,
): Promise<string | null> {
  const others = ((await occurrenceItems(tx, [o.queueId])).get(o.queueId) ?? []).filter(
    (i) => i.item.id !== row.id,
  );
  const mine = row.queueNumber;
  const passed =
    mine !== null &&
    others.some(
      (i) => (i.status === 'in_room' || i.status === 'done') && (i.item.ticketNumber ?? 0) > mine,
    );
  const walkIn = row.source === 'walk_in';
  return arrivalPlace(
    others.map((i) => i.item),
    {
      id: row.id,
      waiting: true,
      ticketNumber: ticket,
      slotStart: mine === null && !walkIn ? row.startsAt : null,
      arrivedAt: at,
      walkIn,
      emergencyAt: null,
      placedAfter: null,
      manualAfter: null,
      manualAt: null,
    },
    rule,
    passed,
  );
}

@Injectable()
export class QueueMovesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TicketLinks) private readonly links: TicketLinks,
  ) {}

  arrive(
    who: Who,
    id: string,
    body: QueueCommandRequest,
    requestId: string,
  ): Promise<QueueArriveResult> {
    return this.tenants.run(who.scope, (tx) => this.arriveIn(tx, who, id, body, requestId));
  }

  noShow(who: Who, id: string, body: QueueCommandRequest, requestId: string) {
    return this.tenants.run(who.scope, (tx) => this.noShowIn(tx, who, id, body, requestId));
  }

  /** «حضر» (or the undo of a no-show) in the caller's transaction (A-05-09: offline too). */
  arriveIn(
    tx: Tx,
    who: Who,
    id: string,
    body: QueueCommandRequest,
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueArriveResult> {
    return this.#move(tx, who, id, 'arrive', body, requestId, dayAt) as Promise<QueueArriveResult>;
  }

  /** «لم يحضر» in the caller's transaction (A-05-09: offline too). */
  noShowIn(
    tx: Tx,
    who: Who,
    id: string,
    body: QueueCommandRequest,
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueMoveResult> {
    return this.#move(tx, who, id, 'no_show', body, requestId, dayAt);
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
        // The occurrence before the booking, as every queue write locks them (A-05-04 review B1).
        await lockOccurrence(tx, due.occurrence.queueId);
        const row = await lockDue(tx, due.id);
        if (row?.status !== 'booked' && row?.status !== 'confirmed') continue;
        await this.#write(tx, actor, row, 'no_show', due.occurrence);
      }
    });
  }

  async #move(
    tx: Tx,
    who: Who,
    id: string,
    move: Move,
    body: QueueCommandRequest,
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueMoveResult | QueueArriveResult> {
    const opened = await openCommand(
      tx,
      who,
      this.clock,
      id,
      body,
      move,
      requestId,
      'queue.manage',
      dayAt,
    );
    const { row, actor, occurrence } = opened;
    if (opened.claim === 'new') {
      // A-11a-04: a request is accepted first.
      if (isWaiting(row) || queueRefusal(row.status, move) !== null)
        throw ApiError.invalidTransition(row.status);
      const refusal = dayRefusal({
        status: row.status,
        action: move,
        occurrenceDate: occurrence.date,
        today: opened.today,
        end: occurrence.end,
        now: opened.dayNow,
      });
      if (refusal) throw new ApiError(409, refusal);
      await this.#write(tx, actor, row, move, occurrence);
    }
    const now = this.clock.now();
    const answer = await answerOf(tx, who.scope.tenantId, opened.reach, row, occurrence, now);
    if (move !== 'arrive') return answer;
    // A-05-07: the ticket to print; a replay answers the same link (the token is derived).
    const token = await mintTicket(
      tx,
      this.links,
      who.scope.tenantId,
      row.id,
      occurrence,
      opened.zone,
      now,
    );
    const ticket = await buildTicket(tx, this.links, {
      tenantId: who.scope.tenantId,
      branchId: row.branchId,
      token,
      ...answer,
      now,
      copy: false,
    });
    return { ...answer, ticket };
  }

  /** The move written: version, entry, status, history and audit. */
  async #write(
    tx: Tx,
    actor: QueueActor,
    row: AppointmentRow,
    move: Move,
    o: DayOccurrence,
  ): Promise<void> {
    const { rule } = await bumpOccurrence(tx, actor.tenantId, o);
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
    const placedAfter = await placeOnArrival(tx, row, o, rule, ticket, actor.at);
    await writeArrival(tx, actor, row.id, o.queueId, ticket, placedAfter);
    const undo = row.status === 'no_show';
    const late = row.queueNumber === null ? lateMinutes(row.startsAt, actor.at) : null;
    await writeQueueStatus(tx, actor, row.id, {
      status: queueTarget(row.status, move),
      kind: undo ? 'no_show_undone' : 'arrived',
      event: undo ? 'queue.no_show_undone' : 'queue.arrived',
      data: { ticketNumber: ticket, ...(late === null ? {} : { lateMinutes: late }) },
    });
  }
}
