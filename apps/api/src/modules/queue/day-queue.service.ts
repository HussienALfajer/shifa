// The doctor's day around the calls (spec A-05 criteria 10–12, 30, 33, 34, 43; SCH-24, SCH-25;
// slice A-05-04; contract rows Delay, Room for the day and «دوري»):
// * the delay of an occurrence (`queue.manage`, a doctor their own): minutes (5–180) with a reason
//   key, or «بدأ»; DELETE clears it; every expected time moves on the next read (never stored);
//   the answer says how many waiting patients it moved. Audit `queue.delay` / `queue.delay_cleared`
//   with the minutes and keys only.
// * the doctor's room for the day (`queue.manage`): an active room of the occurrence's branch (404
//   otherwise), or null back to the default; audit `queue.room_set`.
// * «دوري» (`queue.call`): the member's own card of today in the branch asked (else the session's,
//   else the first where they have a schedule), as the board shows it, and the next occurrence of
//   today after now that is not the card's.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  QueueCardResult,
  QueueCommandRequest,
  QueueDelayRequest,
  QueueDelayResult,
  QueueMine,
  QueueRoomRequest,
} from '@shifa/contracts';
import { type AuditEventName, auditEvent, type Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { unsignedCounts } from '../clinical/index.ts';
import { activeRooms, memberOfUser, scheduleBranchesOf } from '../scheduling/index.ts';
import { viewReach, type Who } from './access.ts';
import { buildBoard } from './board.ts';
import { insertDelay, type NewDelay, setDayRoom } from './call-store.ts';
import { loadDay } from './day.ts';
import { cardAnswer, openQueue, type QueueOpened } from './queue-command.ts';
import { bumpOccurrence } from './queue-store.ts';

type Data = Record<string, string | number | boolean | null>;

@Injectable()
export class QueueDayService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  setDelay(who: Who, queueId: string, body: QueueDelayRequest, requestId: string) {
    return this.tenants.run(who.scope, (tx) => this.setDelayIn(tx, who, queueId, body, requestId));
  }

  setDelayIn(
    tx: Tx,
    who: Who,
    queueId: string,
    body: QueueDelayRequest,
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueDelayResult> {
    const started = body.started === true;
    return this.#delay(
      tx,
      who,
      queueId,
      body,
      {
        kind: started ? 'started' : 'minutes',
        minutes: started ? null : (body.minutes ?? null),
        reason: body.reason ?? null,
      },
      'queue.delay',
      { minutes: body.minutes ?? null, reason: body.reason ?? null, started },
      requestId,
      dayAt,
    );
  }

  clearDelay(who: Who, queueId: string, body: QueueCommandRequest, requestId: string) {
    return this.tenants.run(who.scope, (tx) =>
      this.clearDelayIn(tx, who, queueId, body, requestId),
    );
  }

  clearDelayIn(
    tx: Tx,
    who: Who,
    queueId: string,
    body: QueueCommandRequest,
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueDelayResult> {
    return this.#delay(
      tx,
      who,
      queueId,
      body,
      { kind: 'cleared', minutes: null, reason: null },
      'queue.delay_cleared',
      {},
      requestId,
      dayAt,
    );
  }

  setRoom(who: Who, queueId: string, body: QueueRoomRequest, requestId: string) {
    return this.tenants.run(who.scope, (tx) => this.setRoomIn(tx, who, queueId, body, requestId));
  }

  async setRoomIn(
    tx: Tx,
    who: Who,
    queueId: string,
    body: QueueRoomRequest,
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueCardResult> {
    const opened = await openQueue(
      tx,
      who,
      this.clock,
      queueId,
      body,
      'room',
      'queue.manage',
      requestId,
      queueId,
      dayAt,
    );
    const o = opened.occurrence;
    if (opened.claim === 'new') {
      if (o.date !== opened.today) throw new ApiError(409, 'occurrence_not_live');
      if (body.roomId !== null) {
        const rooms = await activeRooms(tx, o.branchId);
        if (!rooms.some((r) => r.id === body.roomId)) throw new NotFoundException();
      }
      await bumpOccurrence(tx, opened.actor.tenantId, o);
      await setDayRoom(
        tx,
        opened.actor,
        { memberId: o.memberId, branchId: o.branchId, date: o.date },
        body.roomId,
      );
      await this.#audit(tx, who, opened, 'queue.room_set', { roomId: body.roomId });
    }
    const { card } = await cardAnswer(tx, who.scope.tenantId, opened.reach, o, this.clock.now());
    return { card };
  }

  mine(who: Who, branchId: string | undefined): Promise<QueueMine> {
    // One snapshot: the card's version and its entries from the same moment (the read writes
    // nothing), or the page holds a version newer than its entries and ignores that write's signal.
    return this.tenants.read(who.scope, async (tx) => {
      const me = await memberOfUser(tx, who.scope.userId);
      const branches = branchId
        ? [branchId]
        : who.scope.branchId
          ? [who.scope.branchId]
          : me
            ? await scheduleBranchesOf(tx, me)
            : [];
      const now = this.clock.now();
      const unsigned = await unsignedCounts(tx, who, now);
      let fallback: QueueMine | null = null;
      for (const branch of branches) {
        const { here } = who.permissions.rolesGranting(who.principal, 'queue.call', branch);
        if (here.length === 0) {
          if (branchId) throw new ApiError(403, 'forbidden');
          continue;
        }
        // The member's own queue, with "my patients only" applied as on the board (review B1).
        const reach = { ...(await viewReach(tx, who, branch)), reach: 'own' as const, me };
        const day = await loadDay(tx, who.scope.tenantId, branch, reach, now);
        const board = await buildBoard(tx, day);
        await reach.extras?.(tx, board.entries);
        const card = me ? (board.shown.find((c) => c.doctor.memberId === me) ?? null) : null;
        const next =
          (me ? (day.occurrences.get(me) ?? []) : []).find(
            (o) => o.start.getTime() > now.getTime() && o.queueId !== card?.queueId,
          ) ?? null;
        const answer: QueueMine = {
          timeZone: day.zone,
          now: now.toISOString(),
          card,
          nextOccurrence: next
            ? {
                start: next.start.toISOString(),
                end: next.end.toISOString(),
                mode: next.mode,
                bookedCount: day.rows.filter((r) => day.queueOf.get(r.id) === next.queueId).length,
              }
            : null,
          ...unsigned,
        };
        if (card) return answer;
        fallback ??= answer;
      }
      const none = { card: null, nextOccurrence: null };
      return fallback ?? { timeZone: 'UTC', now: now.toISOString(), ...none, ...unsigned };
    });
  }

  async #delay(
    tx: Tx,
    who: Who,
    queueId: string,
    body: QueueCommandRequest,
    delay: Omit<NewDelay, 'queueId'>,
    event: AuditEventName,
    data: Data,
    requestId: string,
    dayAt?: Date,
  ): Promise<QueueDelayResult> {
    const opened = await openQueue(
      tx,
      who,
      this.clock,
      queueId,
      body,
      'delay',
      'queue.manage',
      requestId,
      queueId,
      dayAt,
    );
    const o = opened.occurrence;
    if (opened.claim === 'new') {
      if (o.date !== opened.today) throw new ApiError(409, 'occurrence_not_live');
      await bumpOccurrence(tx, opened.actor.tenantId, o);
      await insertDelay(tx, opened.actor, { queueId, ...delay });
      await this.#audit(tx, who, opened, event, data);
    }
    const { card } = await cardAnswer(tx, who.scope.tenantId, opened.reach, o, this.clock.now());
    return { card, affectedCount: card.waiting.length };
  }

  async #audit(
    tx: Tx,
    who: Who,
    opened: QueueOpened,
    event: AuditEventName,
    data: Data,
  ): Promise<void> {
    await tx.insert(auditEvent).values({
      tenantId: who.scope.tenantId,
      actorId: who.scope.userId,
      targetId: opened.occurrence.queueId,
      event,
      requestId: opened.actor.requestId,
      data,
    });
  }
}
