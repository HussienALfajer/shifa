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
  DelayAudience,
  DelayTold,
  QueueCardResult,
  QueueCommandRequest,
  QueueDelayClearRequest,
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
import { delayAudience, delayBegan } from '../messaging/index.ts';
import { activeRooms, memberOfUser, scheduleBranchesOf, todayIn } from '../scheduling/index.ts';
import { assertManage, viewReach, type Who } from './access.ts';
import { buildBoard } from './board.ts';
import { insertDelay, latestDelays, type NewDelay, setDayRoom } from './call-store.ts';
import { branchZone, loadDay } from './day.ts';
import { assertMaySend, delayOfShift, maySendIn, newsOfDelay } from './delay-news.ts';
import { cardAnswer, findOccurrence, openQueue, type QueueOpened } from './queue-command.ts';
import { bumpOccurrence } from './queue-store.ts';

type Data = Record<string, string | number | boolean | null>;

/** A doctor's queue of several branches: 0 at work, 1 with somebody there, 2 to come, 3 over, 4 none. */
function rankOf({ card }: QueueMine): number {
  if (card === null) return 4;
  if (card.state !== 'before' && card.state !== 'ended') return 0;
  if (card.inRoom !== null || card.waiting.length > 0) return 1;
  return card.state === 'before' ? 2 : 3;
}

const startOf = ({ card, nextOccurrence }: QueueMine): number =>
  Date.parse(card?.occurrence.start ?? nextOccurrence?.start ?? '9999-12-31');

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

  clearDelay(who: Who, queueId: string, body: QueueDelayClearRequest, requestId: string) {
    return this.tenants.run(who.scope, (tx) =>
      this.clearDelayIn(tx, who, queueId, body, requestId),
    );
  }

  clearDelayIn(
    tx: Tx,
    who: Who,
    queueId: string,
    body: QueueDelayClearRequest,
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
      await bumpOccurrence(tx, opened.actor, o);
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
      const answers: QueueMine[] = [];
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
        answers.push({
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
        });
      }
      // Where they work now; else where somebody is left, the shift to come, and one that is over last,
      // so a morning that ended in one branch does not hide the other branch's (A-13 audit).
      answers.sort((a, b) => rankOf(a) - rankOf(b) || startOf(a) - startOf(b));
      const none = { card: null, nextOccurrence: null };
      return answers[0] ?? { timeZone: 'UTC', now: now.toISOString(), ...none, ...unsigned };
    });
  }

  /** Who would be told of a delay (A-09-03); nothing is written. */
  audience(who: Who, queueId: string, minutes: number): Promise<DelayAudience> {
    return this.tenants.run(who.scope, async (tx) => {
      const now = this.clock.now();
      const { tenantId } = who.scope;
      const o = await findOccurrence(tx, tenantId, queueId, who.scope.branchId, now);
      if (!o) throw new NotFoundException();
      const reach = await assertManage(tx, who, o.branchId, o.memberId, null, 'queue.manage');
      const zone = await branchZone(tx, o.branchId);
      if (o.date !== todayIn(zone, this.clock)) throw new ApiError(409, 'occurrence_not_live');
      const shift = await delayOfShift(tx, { tenantId, reach, occurrence: o, minutes, now });
      return delayAudience(tx, shift, maySendIn(who, o.branchId));
    });
  }

  async #delay(
    tx: Tx,
    who: Who,
    queueId: string,
    body: QueueCommandRequest & { notify?: boolean | undefined },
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
    const { tenantId } = who.scope;
    const now = this.clock.now();
    const notify = body.notify === true;
    if (notify) assertMaySend(who, o.branchId);
    let told: DelayTold | null = null;
    if (opened.claim === 'new') {
      if (o.date !== opened.today) throw new ApiError(409, 'occurrence_not_live');
      await bumpOccurrence(tx, opened.actor, o);
      const { reach } = opened;
      const minutes = delay.minutes ?? 0;
      const shift = await delayOfShift(tx, { tenantId, reach, occurrence: o, minutes, now });
      const delayId = await insertDelay(tx, opened.actor, { queueId, ...delay });
      told = await newsOfDelay(tx, shift, { delayId, kind: delay.kind, notify });
      await this.#audit(tx, who, opened, event, notify ? { ...data, notify } : data);
    } else if (notify) {
      // The same command again: what it began, as it stands.
      const last = (await latestDelays(tx, [queueId])).get(queueId);
      if (last) told = await delayBegan(tx, last.id);
    }
    const { card } = await cardAnswer(tx, tenantId, opened.reach, o, now);
    return { card, affectedCount: card.waiting.length, told };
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
