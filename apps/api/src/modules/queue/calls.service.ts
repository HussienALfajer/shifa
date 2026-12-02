// The calls (spec A-05 criteria 2, 8–10, 30, 35; SCH-22; slice A-05-04; contract rows «التالي»,
// Undo «التالي», Recall, Call a patient now, Back to waiting, Reopen): `queue.call` in the
// occurrence's branch (a doctor their own queue). Every write runs in one transaction under the
// occurrence's row lock (taken before any appointment's), so presses at once queue in order:
// * «التالي»: the patient in the room becomes done and the first waiting one is called into the
//   room (a call row: number, room, time, device; history `done` and `called`, audit `queue.done`
//   and `queue.called`); with nobody waiting the visit only ends (`call` null); with nobody at all
//   409 `nobody_waiting`; on another day 409 `occurrence_not_live`. A press decided on an older
//   card (`expectVersion`) after another call answers 409 `already_called` with that call.
// * Call a chosen waiting patient (409 `stale` on an older card), the same way.
// * Recall: the patient in the room again, at most every 10 s (429 `recall_too_soon`).
// * Undo of «التالي» within 8 s while the occurrence's version is the call's: the called patient
//   back to waiting (their place unchanged: first), the one done back in the room.
// * Back to waiting: first among the waiting (a place by hand at the top, G14).
// * Reopen a visit done today: back in the room; whoever was there goes first among the waiting.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AppointmentStatus,
  QUEUE_CALL_RULES,
  type QueueCallEntryRequest,
  type QueueCallResult,
  type QueueCardResult,
  type QueueCommandRequest,
  type QueueMoveResult,
  type QueueNextRequest,
  type QueueRecallResult,
} from '@shifa/contracts';
import { NIL_ANCHOR, type Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  dayRefusal,
  entriesByAppointment,
  findAppointment,
  type QueueAction,
  type QueueActor,
  queueRefusal,
  queueTarget,
  writeQueueNote,
  writeQueueStatus,
} from '../appointments/index.ts';
import type { Reach, Who } from './access.ts';
import { branchRooms, callOf, pickRoom } from './call-facts.ts';
import { type CallState, callState } from './call-state.ts';
import {
  callById,
  insertCall,
  lastCalls,
  markUndone,
  writeInRoom,
  writeOutOfRoom,
  writeRecall,
} from './call-store.ts';
import { answerOf, type Opened, openCommand } from './command.ts';
import type { DayOccurrence } from './day.ts';
import { cardAnswer, openQueue } from './queue-command.ts';
import { bumpOccurrence, versionsOf, writeManualPlace } from './queue-store.ts';

/** What a call write acts with: the occurrence, the member's reach and the actor. */
interface Acting {
  occurrence: DayOccurrence;
  reach: Reach;
  actor: QueueActor;
}

/** The appointment's status changed by a queue move, with its history and audit rows. */
function moveStatus(
  tx: Tx,
  actor: QueueActor,
  id: string,
  from: AppointmentStatus,
  action: QueueAction,
  note: Parameters<typeof writeQueueNote>[3],
) {
  return writeQueueStatus(tx, actor, id, { status: queueTarget(from, action), ...note });
}

@Injectable()
export class QueueCallsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  next(who: Who, queueId: string, body: QueueNextRequest, requestId: string) {
    return this.tenants.run(who.scope, async (tx): Promise<QueueCallResult> => {
      const opened = await openQueue(
        tx,
        who,
        this.clock,
        queueId,
        body,
        'next',
        'queue.call',
        requestId,
      );
      if (opened.claim === 'replay') return this.#replay(tx, who, opened, body.commandId);
      const o = opened.occurrence;
      if (o.date !== opened.today) throw new ApiError(409, 'occurrence_not_live');
      const state = await callState(tx, o);
      if (body.expectVersion !== undefined && body.expectVersion !== state.version) {
        const last = (await lastCalls(tx, [o.queueId], 'call')).get(o.queueId);
        if (last && last.versionAfter > body.expectVersion) {
          const { card } = await cardAnswer(
            tx,
            who.scope.tenantId,
            opened.reach,
            o,
            this.clock.now(),
          );
          throw ApiError.alreadyCalled(card, await callOf(tx, last, card.doctor.name));
        }
      }
      const first = state.waiting[0] ?? null;
      if (!state.inRoom && !first) throw new ApiError(409, 'nobody_waiting');
      return this.#callInto(tx, who, opened, state, first?.id ?? null, body.commandId);
    });
  }

  callEntry(who: Who, id: string, body: QueueCallEntryRequest, requestId: string) {
    return this.tenants.run(who.scope, async (tx): Promise<QueueCallResult> => {
      const opened = await openCommand(
        tx,
        who,
        this.clock,
        id,
        body,
        'call',
        requestId,
        'queue.call',
      );
      if (opened.claim === 'replay') return this.#replay(tx, who, opened, body.commandId);
      this.#allowed(opened, 'call');
      const o = opened.occurrence;
      const version = (await versionsOf(tx, [o.queueId])).get(o.queueId) ?? 0;
      if (version !== body.expectVersion) {
        const { card } = await cardAnswer(
          tx,
          who.scope.tenantId,
          opened.reach,
          o,
          this.clock.now(),
        );
        throw ApiError.staleCard(card);
      }
      const state = await callState(tx, o);
      return this.#callInto(tx, who, opened, state, id, body.commandId);
    });
  }

  recall(who: Who, queueId: string, body: QueueCommandRequest, requestId: string) {
    return this.tenants.run(who.scope, async (tx): Promise<QueueRecallResult> => {
      const opened = await openQueue(
        tx,
        who,
        this.clock,
        queueId,
        body,
        'recall',
        'queue.call',
        requestId,
      );
      const o = opened.occurrence;
      const { actor } = opened;
      if (opened.claim === 'new') {
        if (o.date !== opened.today) throw new ApiError(409, 'occurrence_not_live');
        const state = await callState(tx, o);
        if (!state.inRoom) throw new ApiError(409, 'nobody_in_room');
        const last = (await lastCalls(tx, [o.queueId])).get(o.queueId);
        const gap = QUEUE_CALL_RULES.recallGapSeconds * 1000;
        if (last && actor.at.getTime() - new Date(last.at).getTime() < gap) {
          throw new ApiError(429, 'recall_too_soon');
        }
        const { version } = await bumpOccurrence(tx, actor.tenantId, o);
        const count = await writeRecall(tx, actor, state.inRoom.id);
        const roomId = await this.#roomOf(tx, o, state.inRoom.id);
        const ticketNumber = ticketOf(state.inRoom);
        await insertCall(tx, actor, {
          id: body.commandId,
          queueId: o.queueId,
          appointmentId: state.inRoom.id,
          ticketNumber,
          roomId,
          kind: 'recall',
          doneAppointmentId: null,
          versionAfter: version,
        });
        await writeQueueNote(tx, actor, state.inRoom.id, {
          kind: 'recalled',
          event: 'queue.recalled',
          data: { ticketNumber, callId: body.commandId, recallCount: count },
        });
      }
      const row = await callById(tx, body.commandId);
      if (!row) throw new NotFoundException();
      const { card } = await cardAnswer(tx, who.scope.tenantId, opened.reach, o, this.clock.now());
      return { card, call: await callOf(tx, row, card.doctor.name) };
    });
  }

  undo(who: Who, callId: string, body: QueueCommandRequest, requestId: string) {
    return this.tenants.run(who.scope, async (tx): Promise<QueueCardResult> => {
      const call = await callById(tx, callId);
      if (!call) throw new NotFoundException();
      const opened = await openQueue(
        tx,
        who,
        this.clock,
        call.queueId,
        body,
        'undo',
        'queue.call',
        requestId,
        callId,
      );
      const o = opened.occurrence;
      const { actor } = opened;
      if (opened.claim === 'new') {
        const version = (await versionsOf(tx, [o.queueId])).get(o.queueId) ?? 0;
        const window = QUEUE_CALL_RULES.undoSeconds * 1000;
        if (
          call.kind !== 'call' ||
          call.undoneAt !== null ||
          actor.at.getTime() - new Date(call.at).getTime() > window ||
          version !== call.versionAfter
        ) {
          throw new ApiError(409, 'undo_expired');
        }
        await bumpOccurrence(tx, actor.tenantId, o);
        await writeOutOfRoom(tx, actor, call.appointmentId, 'waiting');
        await moveStatus(tx, actor, call.appointmentId, 'in_room', 'back_to_waiting', {
          kind: 'back_to_waiting',
          event: 'queue.call_undone',
          data: { callId, ticketNumber: call.ticketNumber },
        });
        if (call.doneAppointmentId) {
          await writeInRoom(tx, actor, call.doneAppointmentId, 'restored');
          await moveStatus(tx, actor, call.doneAppointmentId, 'done', 'reopen', {
            kind: 'done_undone',
            event: 'queue.reopened',
            data: { callId, undo: true },
          });
        }
        await markUndone(tx, callId, actor.at);
      }
      const { card } = await cardAnswer(tx, who.scope.tenantId, opened.reach, o, this.clock.now());
      return { card };
    });
  }

  backToWaiting(who: Who, id: string, body: QueueCommandRequest, requestId: string) {
    return this.tenants.run(who.scope, async (tx): Promise<QueueMoveResult> => {
      const opened = await openCommand(
        tx,
        who,
        this.clock,
        id,
        body,
        'back_to_waiting',
        requestId,
        'queue.call',
      );
      if (opened.claim === 'new') {
        this.#allowed(opened, 'back_to_waiting');
        await bumpOccurrence(tx, opened.actor.tenantId, opened.occurrence);
        await this.#toWaitingFirst(tx, opened.actor, opened.occurrence, id, {});
      }
      return answerOf(
        tx,
        who.scope.tenantId,
        opened.reach,
        opened.row,
        opened.occurrence,
        this.clock.now(),
      );
    });
  }

  reopen(who: Who, id: string, body: QueueCommandRequest, requestId: string) {
    return this.tenants.run(who.scope, async (tx): Promise<QueueMoveResult> => {
      const opened = await openCommand(
        tx,
        who,
        this.clock,
        id,
        body,
        'reopen',
        requestId,
        'queue.call',
      );
      if (opened.claim === 'new') {
        this.#allowed(opened, 'reopen');
        const { actor, occurrence: o } = opened;
        const state = await callState(tx, o);
        await bumpOccurrence(tx, actor.tenantId, o);
        if (state.inRoom && state.inRoom.id !== id) {
          await this.#toWaitingFirst(tx, actor, o, state.inRoom.id, { reopen: true });
        }
        await writeInRoom(tx, actor, id, 'reopened');
        await moveStatus(tx, actor, id, 'done', 'reopen', {
          kind: 'done_undone',
          event: 'queue.reopened',
          data: {
            ticketNumber:
              opened.row.queueNumber ??
              (await entriesByAppointment(tx, [id])).get(id)?.ticketNumber ??
              null,
          },
        });
      }
      return answerOf(
        tx,
        who.scope.tenantId,
        opened.reach,
        opened.row,
        opened.occurrence,
        this.clock.now(),
      );
    });
  }

  /** The move table (409 `invalid_transition` with the status) and the day (409 `not_today`). */
  #allowed(opened: Opened, action: QueueAction): void {
    const { row, occurrence, actor } = opened;
    if (queueRefusal(row.status, action) !== null) throw ApiError.invalidTransition(row.status);
    const refusal = dayRefusal({
      status: row.status,
      action,
      occurrenceDate: occurrence.date,
      today: opened.today,
      end: occurrence.end,
      now: actor.at,
    });
    if (refusal) throw new ApiError(409, refusal);
  }

  /** The patient in the room back to waiting, first among the waiting. */
  async #toWaitingFirst(
    tx: Tx,
    actor: QueueActor,
    o: DayOccurrence,
    id: string,
    data: Record<string, number | boolean | null>,
  ): Promise<void> {
    await writeOutOfRoom(tx, actor, id, 'waiting');
    await writeManualPlace(tx, actor, id, o.queueId, NIL_ANCHOR);
    await moveStatus(tx, actor, id, 'in_room', 'back_to_waiting', {
      kind: 'back_to_waiting',
      event: 'queue.back_to_waiting',
      data,
    });
  }

  /** The room a call of `appointmentId` goes to (its own, the day's, the default), or null. */
  async #roomOf(tx: Tx, o: DayOccurrence, appointmentId: string): Promise<string | null> {
    const row = await findAppointment(tx, appointmentId);
    const rooms = await branchRooms(tx, o.branchId, o.date);
    return pickRoom(rooms, o.memberId, row?.roomId ?? null)?.id ?? null;
  }

  /** Finishes the patient in the room and calls `calledId` (null: nobody), in one write. */
  async #callInto(
    tx: Tx,
    who: Who,
    acting: Acting,
    state: CallState,
    calledId: string | null,
    commandId: string,
  ): Promise<QueueCallResult> {
    const { actor, occurrence: o } = acting;
    const { version } = await bumpOccurrence(tx, actor.tenantId, o);
    const done = state.inRoom;
    if (done) {
      await writeOutOfRoom(tx, actor, done.id, 'done');
      await moveStatus(tx, actor, done.id, 'in_room', 'finish', {
        kind: 'done',
        event: 'queue.done',
        data: { ticketNumber: ticketOf(done) },
      });
    }
    const called = calledId === null ? null : state.waiting.find((w) => w.id === calledId);
    if (calledId !== null && !called) throw new Error('the called patient is not waiting');
    if (called) {
      const roomId = await this.#roomOf(tx, o, called.id);
      const ticketNumber = ticketOf(called);
      await writeInRoom(tx, actor, called.id, 'called');
      await insertCall(tx, actor, {
        id: commandId,
        queueId: o.queueId,
        appointmentId: called.id,
        ticketNumber,
        roomId,
        kind: 'call',
        doneAppointmentId: done?.id ?? null,
        versionAfter: version,
      });
      await moveStatus(tx, actor, called.id, 'waiting', 'call', {
        kind: 'called',
        event: 'queue.called',
        data: { ticketNumber, callId: commandId, roomId },
      });
    }
    return this.#replay(tx, who, acting, commandId, done?.id ?? null);
  }

  /** The answer of a call write: the card now, the call made, the entry finished. */
  async #replay(
    tx: Tx,
    who: Who,
    acting: Acting,
    commandId: string,
    doneId: string | null = null,
  ): Promise<QueueCallResult> {
    const row = await callById(tx, commandId);
    const { card, entries } = await cardAnswer(
      tx,
      who.scope.tenantId,
      acting.reach,
      acting.occurrence,
      this.clock.now(),
    );
    const finished = row?.doneAppointmentId ?? doneId;
    return {
      card,
      call: row ? await callOf(tx, row, card.doctor.name) : null,
      done: finished ? (entries.get(finished) ?? null) : null,
    };
  }
}

/** A waiting or in-room patient's ticket number (every arrival has one, criterion 7). */
function ticketOf(item: { ticketNumber: number | null }): number {
  if (item.ticketNumber === null) throw new Error('an arrived patient without a ticket number');
  return item.ticketNumber;
}
