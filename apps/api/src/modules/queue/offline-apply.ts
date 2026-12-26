// One handler per offline command type (spec A-05 criteria 22–25; slice A-05-09; the screen
// contract's offline command table). Each runs its online twin's in-transaction core with the
// command's id as `commandId` and its device time (the core keeps it on the history), in the
// transaction the upload opened for the command; a 409 of the core is the command's conflict.
// * `arrive` remaps the ticket number and public token the device printed (both tokens keep
//   working for the day); an automatic no-show met is undone (`auto_no_show_undone`), a no-show
//   by hand is a conflict (`invalid_transition`); `undo_no_show` undoes either.
// * `no_show` of a patient who is waiting only when the device showed them waiting (`arrived`).
// * `next` names the patient the device called (OD-176); `call` and `move` are re-applied against
//   the server's state without the card's version (a move `after` a patient gone: `stale`).
// * `delay`, `clear_delay` and `room`: last write wins, the history keeps both.
// * `register_patient` and `add_walk_in` (part 2): the chart and the walk-in.
// * `issue_invoice`, `pay`, `deposit` and `refund` (A-06-08): the billing module's offline cores, each reference to an
//   earlier command of the same member resolved through its stored result (`depends_on_failed`
//   when it did not write what is named); a conflict the core met while writing the money is kept
//   (`kept`) and stored as the command's conflict, with what it wrote.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  OFFLINE_COMMAND_RULES,
  type OfflineCommand,
  PROVISIONAL_TICKET_TOKEN,
  type QueueCommandRequest,
} from '@shifa/contracts';
import type { OfflineStoredResult, Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { entriesByAppointment, findAppointment } from '../appointments/index.ts';
import {
  type OfflineBillingResult,
  offlineIssue,
  offlineReceive,
  offlineRefund,
} from '../billing/index.ts';
import { signalInvoiceVisit } from '../clinical/index.ts';
import { TicketLinks } from '../identity/index.ts';
import { assertManage, type Who } from './access.ts';
import { QueueCallsService } from './calls.service.ts';
import { branchZone } from './day.ts';
import { QueueDayService } from './day-queue.service.ts';
import { QueueMovesService } from './moves.service.ts';
import { DependsOnFailed, OfflineRegistration } from './offline-registration.ts';
import { keptOnline, storedResult } from './offline-result-store.ts';
import { QueueOrderService } from './order.service.ts';
import { findOccurrence } from './queue-command.ts';
import { ticketToken } from './ticket-token.ts';
import { registerProvisionalToken } from './tickets.ts';

/** What an applied command answers besides `applied`; `kept`: a conflict met, the money written. */
export type Applied = Omit<OfflineStoredResult, 'conflict' | 'rejected'> & {
  kept?: OfflineStoredResult['conflict'];
};

export interface ApplyContext {
  tx: Tx;
  who: Who;
  requestId: string;
  /** The device time bounded by the server's clock: decides the day (criterion 22's edge case). */
  dayAt: Date;
  /** The server's time of the upload. */
  now: Date;
  /** The uploading device (the session's). */
  deviceId: string;
}

const plain = (): Applied => ({ remaps: {}, notice: null, duplicateOf: [] });

/** The appointment or occurrence a command acts on (a conflict's detail is read from it). */
export function targetOf(c: OfflineCommand): { appointmentId?: string; queueId?: string } {
  switch (c.type) {
    case 'register_patient':
    case 'add_walk_in':
    case 'issue_invoice':
    case 'pay':
    case 'deposit':
    case 'refund':
      return {};
    case 'next':
      return c.payload.appointmentId
        ? { appointmentId: c.payload.appointmentId, queueId: c.payload.queueId }
        : { queueId: c.payload.queueId };
    case 'recall':
    case 'clear_delay':
    case 'delay':
    case 'room':
      return { queueId: c.payload.queueId };
    case 'arrive':
    case 'undo_no_show':
    case 'no_show':
    case 'call':
    case 'back_to_waiting':
    case 'reopen':
    case 'emergency':
    case 'move':
      return { appointmentId: c.payload.appointmentId };
  }
}

@Injectable()
export class OfflineApply {
  constructor(
    @Inject(QueueMovesService) private readonly moves: QueueMovesService,
    @Inject(QueueCallsService) private readonly calls: QueueCallsService,
    @Inject(QueueOrderService) private readonly order: QueueOrderService,
    @Inject(QueueDayService) private readonly day: QueueDayService,
    @Inject(OfflineRegistration) private readonly registration: OfflineRegistration,
    @Inject(TicketLinks) private readonly links: TicketLinks,
  ) {}

  /** Applies the command through its online twin's core; throws the core's errors. */
  async apply(ctx: ApplyContext, c: OfflineCommand): Promise<Applied> {
    const { tx, who, requestId, dayAt } = ctx;
    const body: QueueCommandRequest = { commandId: c.commandId, deviceTime: c.deviceTime };
    switch (c.type) {
      case 'register_patient':
        return this.registration.register(ctx, c.commandId, c.payload, ctx.now);
      case 'add_walk_in':
        return this.registration.walkIn(ctx, body, c.payload, (id, ticket, queueId) =>
          this.ticketRemaps(ctx, id, ticket, queueId, c.payload),
        );
      case 'arrive':
      case 'undo_no_show':
        return this.#arrive(ctx, body, c.type, c.payload);
      case 'no_show':
        return this.#noShow(ctx, body, c.payload);
      case 'next':
        await this.calls.nextIn(tx, who, c.payload.queueId, body, requestId, {
          named: c.payload.appointmentId,
          done: c.payload.doneAppointmentId,
          dayAt,
        });
        return plain();
      case 'recall':
        await this.calls.recallIn(tx, who, c.payload.queueId, body, requestId, dayAt);
        return plain();
      case 'call':
        await this.calls.callEntryIn(tx, who, c.payload.appointmentId, body, requestId, dayAt);
        return plain();
      case 'back_to_waiting':
        await this.calls.backToWaitingIn(tx, who, c.payload.appointmentId, body, requestId, dayAt);
        return plain();
      case 'reopen':
        await this.calls.reopenIn(tx, who, c.payload.appointmentId, body, requestId, dayAt);
        return plain();
      case 'emergency':
        await this.order.emergencyIn(
          tx,
          who,
          c.payload.appointmentId,
          { ...body, reason: c.payload.reason },
          requestId,
          dayAt,
        );
        return plain();
      case 'move': {
        const { to, afterAppointmentId } = c.payload;
        const move =
          afterAppointmentId === undefined ? { to } : { to, appointmentId: afterAppointmentId };
        await this.order.moveIn(
          tx,
          who,
          c.payload.appointmentId,
          { ...body, ...move },
          requestId,
          dayAt,
        );
        return plain();
      }
      case 'delay': {
        const { minutes, started, reason } = c.payload;
        const delay = {
          ...body,
          ...(minutes === undefined ? {} : { minutes }),
          ...(started === undefined ? {} : { started }),
          ...(reason === undefined ? {} : { reason }),
        };
        await this.day.setDelayIn(tx, who, c.payload.queueId, delay, requestId, dayAt);
        return plain();
      }
      case 'clear_delay':
        await this.day.clearDelayIn(tx, who, c.payload.queueId, body, requestId, dayAt);
        return plain();
      case 'room':
        await this.day.setRoomIn(
          tx,
          who,
          c.payload.queueId,
          { ...body, roomId: c.payload.roomId },
          requestId,
          dayAt,
        );
        return plain();
      case 'issue_invoice': {
        const patientId = await resolvedRef(
          ctx,
          c.payload.patientRef,
          'register_patient',
          'patientId',
        );
        const issued = await offlineIssue(billingCtx(ctx, c), { ...c.payload, patientId });
        const { appointmentId } = c.payload;
        const { tenantId } = who.scope;
        // Its lines are services of the appointment's visit (A-07-06).
        await signalInvoiceVisit(tx, { tenantId, visitId: null, appointmentId });
        return billingApplied(issued);
      }
      case 'pay': {
        const { invoiceRefs, ...rest } = c.payload;
        const invoiceIds: string[] = [];
        for (const ref of invoiceRefs) {
          invoiceIds.push(await resolvedRef(ctx, ref, 'issue_invoice', 'invoiceId'));
        }
        const pay = { kind: 'payment' as const, ...rest, invoiceIds };
        return billingApplied(await offlineReceive(billingCtx(ctx, c), pay));
      }
      case 'deposit': {
        const { invoiceRefs, patientRef, ...rest } = c.payload;
        const invoiceIds: string[] = [];
        for (const ref of invoiceRefs) {
          invoiceIds.push(await resolvedRef(ctx, ref, 'issue_invoice', 'invoiceId'));
        }
        const patientId =
          patientRef === undefined
            ? undefined
            : await resolvedRef(ctx, patientRef, 'register_patient', 'patientId');
        const deposit = { kind: 'deposit' as const, ...rest, invoiceIds, patientId };
        return billingApplied(await offlineReceive(billingCtx(ctx, c), deposit));
      }
      case 'refund': {
        const { receiptRef, invoiceRef, ...rest } = c.payload;
        const receiptId = receiptRef === undefined ? undefined : await receiptOf(ctx, receiptRef);
        const invoiceId =
          invoiceRef === undefined
            ? undefined
            : await resolvedRef(ctx, invoiceRef, 'issue_invoice', 'invoiceId');
        return billingApplied(
          await offlineRefund(billingCtx(ctx, c), { ...rest, receiptId, invoiceId }),
        );
      }
    }
  }

  /**
   * «لم يحضر» offline: a patient who arrived meanwhile without the device knowing it is there, so
   * the no-show is a conflict; one the device showed waiting has left (`arrived`).
   */
  async #noShow(
    ctx: ApplyContext,
    body: QueueCommandRequest,
    { appointmentId: id, arrived }: Extract<OfflineCommand, { type: 'no_show' }>['payload'],
  ): Promise<Applied> {
    const { tx, who, requestId, dayAt } = ctx;
    const row = await findAppointment(tx, id);
    if (!row) throw new NotFoundException();
    await assertManage(tx, who, row.branchId, row.memberId, row.patientId);
    if (row.status === 'waiting' && !arrived && !(await keptOnline(tx, body.commandId))) {
      throw ApiError.invalidTransition(row.status);
    }
    await this.moves.noShowIn(tx, who, id, body, requestId, dayAt);
    return plain();
  }

  /**
   * «حضر» offline: a no-show by the system meanwhile is undone with a notice; one by hand is a
   * conflict (the reception decided); `undo_no_show` undoes either and needs a no-show.
   */
  async #arrive(
    ctx: ApplyContext,
    body: QueueCommandRequest,
    type: 'arrive' | 'undo_no_show',
    payload: Extract<OfflineCommand, { type: 'arrive' }>['payload'],
  ): Promise<Applied> {
    const { tx, who, requestId, dayAt } = ctx;
    const id = payload.appointmentId;
    const row = await findAppointment(tx, id);
    if (!row) throw new NotFoundException();
    // The member's reach first: a status is never answered to someone who may not act on it.
    await assertManage(tx, who, row.branchId, row.memberId, row.patientId);
    let notice: Applied['notice'] = null;
    // A command an online write kept first is the core's replay: the status has moved since.
    const fresh = !(await keptOnline(tx, body.commandId));
    if (fresh && row.status === 'no_show' && type === 'arrive') {
      const by = (await entriesByAppointment(tx, [id])).get(id)?.noShowBy;
      if (by !== 'system') throw ApiError.invalidTransition(row.status);
      notice = { code: 'auto_no_show_undone' };
    } else if (fresh && type === 'undo_no_show' && row.status !== 'no_show') {
      throw ApiError.invalidTransition(row.status);
    }
    const answer = await this.moves.arriveIn(tx, who, id, body, requestId, dayAt);
    const remaps = await this.ticketRemaps(
      ctx,
      id,
      answer.entry.ticketNumber,
      answer.card.queueId,
      payload,
    );
    return { remaps, notice, duplicateOf: [] };
  }

  /**
   * The ticket number and public token the device printed against the server's: the provisional
   * token is recorded for the occurrence's day (its printed QR keeps opening the page), the
   * server's returned for a reprint.
   */
  async ticketRemaps(
    ctx: ApplyContext,
    appointmentId: string,
    ticketNumber: number | null,
    queueId: string,
    printed: {
      provisionalTicketNumber?: number | undefined;
      provisionalToken?: string | undefined;
    },
  ): Promise<Applied['remaps']> {
    const { tx, who } = ctx;
    const remaps: Applied['remaps'] = {};
    const from = printed.provisionalTicketNumber;
    if (from !== undefined && ticketNumber !== null && from !== ticketNumber) {
      remaps.ticketNumber = { from, to: ticketNumber };
    }
    const token = printed.provisionalToken;
    if (token === undefined) return remaps;
    const o = await findOccurrence(tx, who.scope.tenantId, queueId, null, ctx.dayAt);
    if (!o) return remaps;
    const tenantId = who.scope.tenantId;
    const zone = await branchZone(tx, o.branchId);
    // A token of another day, or held by another ticket, is not recorded: the device reprints.
    if (PROVISIONAL_TICKET_TOKEN.exec(token)?.[1] === o.date.replaceAll('-', '')) {
      const input = { tenantId, appointmentId, queueId, date: o.date, zone, token };
      await registerProvisionalToken(tx, input);
    }
    const server = ticketToken(this.links.key, { tenantId, appointmentId, date: o.date });
    remaps.publicToken = { from: token, to: server };
    return remaps;
  }
}

const billingCtx = (ctx: ApplyContext, c: OfflineCommand) => ({
  tx: ctx.tx,
  who: ctx.who,
  clock: { now: () => ctx.now },
  requestId: ctx.requestId,
  deviceId: ctx.deviceId,
  commandId: c.commandId,
  deviceTime: c.deviceTime,
});

function billingApplied(r: OfflineBillingResult): Applied {
  return {
    remaps: r.remaps,
    notice: r.notice,
    duplicateOf: [],
    kept: r.kept,
    ...(r.invoiceId ? { invoiceId: r.invoiceId } : {}),
    ...(r.receiptId ? { receiptId: r.receiptId } : {}),
  };
}

/**
 * An id, or what an earlier command of the outbox wrote (its stored result): only the same
 * member's command of `type` that wrote `field` (a command id is no capability).
 */
async function resolvedRef(
  ctx: ApplyContext,
  ref: string,
  type: OfflineCommand['type'],
  field: 'patientId' | 'invoiceId' | 'receiptId',
): Promise<string> {
  const stored = await storedResult(ctx.tx, ref);
  if (!stored) return ref;
  const id = stored.result[field];
  if (
    stored.type !== type ||
    stored.userId !== ctx.who.scope.userId ||
    stored.outcome === 'rejected' ||
    id === undefined
  ) {
    throw new DependsOnFailed();
  }
  return id;
}

/** A receipt id, or the receipt an earlier `pay` or `deposit` of the member wrote. */
async function receiptOf(ctx: ApplyContext, ref: string): Promise<string> {
  const stored = await storedResult(ctx.tx, ref);
  return resolvedRef(ctx, ref, stored?.type === 'deposit' ? 'deposit' : 'pay', 'receiptId');
}

/** Device time bounded: later than the server's is the server's; older than 36 h is too old. */
export function boundedDeviceTime(deviceTime: string, now: Date): Date | 'too_old' {
  const at = new Date(deviceTime);
  if (at.getTime() > now.getTime()) return now;
  if (now.getTime() - at.getTime() > OFFLINE_COMMAND_RULES.maxAgeHours * 3_600_000) {
    return 'too_old';
  }
  return at;
}
