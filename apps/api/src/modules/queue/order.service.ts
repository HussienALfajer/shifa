// The queue's order by hand (spec A-05 criteria 8, 30; slice A-05-03; contract rows Emergency and
// Order): «طارئ» puts a waiting patient first with a reason key; a move takes a waiting patient up
// or down one place, after the next one («تخطٍّ») or after a chosen waiting patient of the same
// queue, stored as the entry it follows (kept until the patient leaves waiting). Each opens as
// every queue write does (command.ts), refuses a patient not waiting (409 `invalid_transition`
// with the status) or not of today (409 `not_today`); a move decided on another version of the
// card answers 409 `stale` with the card now. Each writes the occurrence's version, the entry, one
// history row and one audit row (the reason key, or `to` and the anchor's id; never a name).
import { Inject, Injectable } from '@nestjs/common';
import type { QueueEmergencyRequest, QueueMoveRequest, QueueMoveResult } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  DEFAULT_RULE,
  NIL_ANCHOR,
  occurrenceItems,
  orderQueue,
  writeQueueNote,
} from '../appointments/index.ts';
import type { Who } from './access.ts';
import { answerOf, type Opened, openCommand } from './command.ts';
import {
  bumpOccurrence,
  lockOccurrence,
  occurrenceRules,
  writeEmergency,
  writeManualPlace,
} from './queue-store.ts';

const moveTarget = () =>
  new RequestValidationError([
    { path: 'body.appointmentId', code: 'custom', reason: 'move_target' },
  ]);

@Injectable()
export class QueueOrderService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  emergency(
    who: Who,
    id: string,
    body: QueueEmergencyRequest,
    requestId: string,
  ): Promise<QueueMoveResult> {
    return this.tenants.run(who.scope, (tx) => this.emergencyIn(tx, who, id, body, requestId));
  }

  async emergencyIn(
    tx: Tx,
    who: Who,
    id: string,
    body: QueueEmergencyRequest,
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueMoveResult> {
    const opened = await openCommand(
      tx,
      who,
      this.clock,
      id,
      body,
      'emergency',
      requestId,
      'queue.manage',
      dayAt,
    );
    if (opened.claim === 'new') {
      this.#assertWaiting(opened);
      await bumpOccurrence(tx, opened.actor.tenantId, opened.occurrence);
      await writeEmergency(tx, opened.actor, opened.row.id, opened.occurrence.queueId, body.reason);
      await writeQueueNote(tx, opened.actor, opened.row.id, {
        kind: 'emergency',
        event: 'queue.emergency',
        data: { reason: body.reason },
      });
    }
    return this.#answer(tx, who, opened);
  }

  move(who: Who, id: string, body: QueueMoveRequest, requestId: string): Promise<QueueMoveResult> {
    return this.tenants.run(who.scope, (tx) => this.moveIn(tx, who, id, body, requestId));
  }

  /**
   * A move by hand. Offline (A-05-09: no `expectVersion`) it is re-applied against the server's
   * order now; `after` a patient no longer waiting is 409 `stale` with the card.
   */
  async moveIn(
    tx: Tx,
    who: Who,
    id: string,
    body: Omit<QueueMoveRequest, 'expectVersion'> & { expectVersion?: number },
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueMoveResult> {
    const opened = await openCommand(
      tx,
      who,
      this.clock,
      id,
      body,
      'move',
      requestId,
      'queue.manage',
      dayAt,
    );
    if (opened.claim === 'new') {
      this.#assertWaiting(opened);
      const { occurrence: o } = opened;
      // Another write of the occurrence waits until this one ends (version and order hold).
      await lockOccurrence(tx, o.queueId);
      const facts = (await occurrenceRules(tx, o.branchId, [o])).get(o.queueId);
      if (body.expectVersion !== undefined && (facts?.version ?? 0) !== body.expectVersion) {
        throw ApiError.staleCard((await this.#answer(tx, who, opened)).card);
      }
      const items = (await occurrenceItems(tx, [o.queueId])).get(o.queueId) ?? [];
      const order = orderQueue(
        items.map((i) => i.item),
        facts?.rule ?? DEFAULT_RULE,
      ).map((e) => e.id);
      const gone =
        body.expectVersion === undefined &&
        body.to === 'after' &&
        body.appointmentId !== undefined &&
        !order.includes(body.appointmentId);
      if (gone) throw ApiError.staleCard((await this.#answer(tx, who, opened)).card);
      const anchor = anchorOf(order, opened.row.id, body);
      if (anchor === null) return this.#answer(tx, who, opened);
      await bumpOccurrence(tx, opened.actor.tenantId, o);
      await writeManualPlace(tx, opened.actor, opened.row.id, o.queueId, anchor);
      await writeQueueNote(tx, opened.actor, opened.row.id, {
        kind: 'moved_in_queue',
        event: 'queue.moved',
        data: { to: body.to, after: anchor },
      });
    }
    return this.#answer(tx, who, opened);
  }

  #assertWaiting({ row, occurrence, today }: Opened): void {
    if (row.status !== 'waiting') throw ApiError.invalidTransition(row.status);
    if (occurrence.date !== today) throw new ApiError(409, 'not_today');
  }

  #answer(tx: Tx, who: Who, opened: Opened): Promise<QueueMoveResult> {
    return answerOf(
      tx,
      who.scope.tenantId,
      opened.reach,
      opened.row,
      opened.occurrence,
      this.clock.now(),
    );
  }
}

/**
 * The entry the moved patient will follow, from the waiting in order now: `up` the one two places
 * before (the top when it becomes first), `down` and `skip` the next one, `after` the chosen
 * waiting patient (400 `move_target` when it is not one, or is the patient itself). Null when the
 * move has nowhere to go (`up` on the first, `down` or `skip` on the last): nothing is written.
 */
function anchorOf(
  order: readonly string[],
  id: string,
  body: Pick<QueueMoveRequest, 'to' | 'appointmentId'>,
): string | null {
  const i = order.indexOf(id);
  if (body.to === 'after') {
    const target = body.appointmentId;
    if (target === undefined || target === id || !order.includes(target)) throw moveTarget();
    return target;
  }
  if (body.appointmentId !== undefined) throw moveTarget();
  if (body.to === 'up') return i <= 0 ? null : (order[i - 2] ?? NIL_ANCHOR);
  return order[i + 1] ?? null;
}
