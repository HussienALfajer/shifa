// The turns a clinic stops and lets go on (spec A-11b criterion 16, OD-297; the scheduling module's
// TURNS_PORT). A leave or closure added on the day takes time away from the shift: its turns read
// `stopped` while it lasts (turn-hours.ts), and go on as they stood once it ends or is taken back. The phones with the
// turn open look again at once; who waits for it to go on is told when it does (`turn_back`).
import { Inject, Injectable } from '@nestjs/common';
import { appointment, type Tx } from '@shifa/db';
import { and, eq, gte, inArray, lt } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { isWaiting } from '../appointments/index.ts';
import { dropTurnBack, hasFollowers, turnMoved, turnNews } from '../realtime/index.ts';
import { type MovingScope, shiftsOf, type TurnPlace, type TurnsPort } from '../scheduling/index.ts';
import type { Reach } from './access.ts';
import { loadDay, occurrencesOn } from './day.ts';
import { turnHours } from './turn-hours.ts';

const ALL: Reach = { reach: 'all', me: null, visible: null };
const DAY = 24 * 60 * 60_000;
const TO_COME = ['booked', 'confirmed', 'waiting'] as const;

@Injectable()
export class StoppedTurns implements TurnsPort {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  async places(tx: Tx, tenantId: string, scope: MovingScope): Promise<Map<string, TurnPlace>> {
    const out = new Map<string, TurnPlace>();
    if (!(await hasFollowers(tx))) return out;
    const now = this.clock.now();
    for (const { branchId, memberId } of await this.#doctors(tx, scope, now)) {
      const day = await loadDay(tx, tenantId, branchId, ALL, now, memberId);
      const { zone, today } = day;
      const occurrences = await occurrencesOn(tx, tenantId, memberId, branchId, zone, today);
      const shifts = occurrences.flatMap((o) => o.hours);
      const planned = await shiftsOf(tx, memberId, branchId, zone, [today], true);
      const listed = new Set(occurrences.map((o) => o.queueId));
      for (const row of day.rows) {
        const queueId = day.queueOf.get(row.id);
        if (queueId === undefined || isWaiting(row)) continue;
        if (!TO_COME.some((status) => status === row.status)) continue;
        const isListed = listed.has(queueId);
        const { off, backAt } = turnHours(row, { shifts, planned, isListed }, now);
        out.set(row.id, { queueId, isStopped: off !== null, backAt });
      }
    }
    return out;
  }

  async changed(
    tx: Tx,
    tenantId: string,
    scope: MovingScope,
    before: ReadonlyMap<string, TurnPlace>,
  ): Promise<void> {
    // Without a turn before, there is none after: this writes no appointment.
    if (before.size === 0) return;
    const now = this.clock.now();
    const queues = new Set<string>();
    for (const [appointmentId, place] of await this.places(tx, tenantId, scope)) {
      const was = before.get(appointmentId);
      if (!was) continue;
      const isBack = was.isStopped && !place.isStopped;
      if (was.isStopped !== place.isStopped || was.queueId !== place.queueId) {
        // An open phone listens to the queue as it was.
        queues.add(was.queueId).add(place.queueId);
      }
      if (!isBack && was.backAt?.getTime() === place.backAt?.getTime()) continue;
      await dropTurnBack(tx, appointmentId);
      const news = { tenantId, kind: 'turn_back' as const, appointmentId, now };
      if (isBack) await turnNews(tx, news);
      // A leave with an end: they are told when it is over, unless it changes before.
      if (place.backAt) await turnNews(tx, { ...news, now: place.backAt });
    }
    for (const queueId of queues) await turnMoved(tx, { tenantId, queueId, now });
  }

  /** Who sees patients around now in the scope: `loadDay` keeps those of the branch's own day. */
  #doctors(tx: Tx, { branchId, memberId }: MovingScope, now: Date) {
    const t = appointment;
    return tx
      .selectDistinct({ branchId: t.branchId, memberId: t.memberId })
      .from(t)
      .where(
        and(
          gte(t.startsAt, new Date(now.getTime() - DAY)),
          lt(t.startsAt, new Date(now.getTime() + DAY)),
          inArray(t.status, [...TO_COME]),
          branchId === null ? undefined : eq(t.branchId, branchId),
          memberId === null ? undefined : eq(t.memberId, memberId),
        ),
      );
  }
}
