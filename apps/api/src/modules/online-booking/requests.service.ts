// «طلبات الحجز» (spec A-11a criteria 20, 22, 37, 39, 41; slice A-11a-04): what waits for an answer in a
// branch, the soonest end first, and the answer. A member answers in the branches where a role of
// theirs may; a support session reads without names. Beside a new chart stands the one it looks
// like, where this member may see it.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AcceptOnlineRequest,
  AppointmentCard,
  DeclineOnlineRequest,
  OnlineRequest,
  OnlineRequestList,
  OnlineRequestsCount,
} from '@shifa/contracts';
import { appointment, onlineChart, type Tx } from '@shifa/db';
import { and, asc, count, eq, gt, inArray, min, sql } from 'drizzle-orm';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  assertFresh,
  cardsOf,
  isDeadlock,
  namesByMember,
  noShowCounts,
  rolesIn,
  similarByChart,
  TODAY_CHANGES_PORT,
  type TodayChangesPort,
  withDeadlockRetry,
} from '../appointments/index.ts';
import { chartVisibility, queueCharts } from '../patients/index.ts';
import { approvesIn } from '../public-page/index.ts';
import { DEFAULT_TIME_ZONE, todayIn, typeRefs } from '../scheduling/index.ts';
import { cursorOf, pageEndOf } from './cursor.ts';
import {
  type Answering,
  acceptMove,
  acceptNew,
  answeredBy,
  assertOpen,
  endRequest,
  lockRequest,
  type OpenRequest,
} from './request-end.ts';

const PAGE = 50;
const DECIDE = 'booking.requests.decide';

export interface Member {
  scope: RequestScope;
  principal: Principal;
  permissions: PermissionCheck;
}

/** 403 unless a role of the member answers requests in `branchId`. */
export function assertDecides({ permissions, principal }: Member, branchId: string): void {
  const { here, elsewhere } = permissions.rolesGranting(principal, DECIDE, branchId);
  if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
}

const waitingIn = (branchId: string, now: Date) =>
  and(
    eq(appointment.branchId, branchId),
    eq(appointment.approval, 'waiting'),
    eq(appointment.status, 'booked'),
    gt(appointment.decideBy, now),
  );

/** How many requests wait in the branch now, and since when the oldest does. */
export async function waitingRequests(
  tx: Tx,
  branchId: string,
  now: Date,
): Promise<{ count: number; oldest: Date | null }> {
  const [row] = await tx
    .select({ count: count(), oldest: min(appointment.createdAt) })
    .from(appointment)
    .where(waitingIn(branchId, now));
  return { count: row?.count ?? 0, oldest: row?.oldest ?? null };
}

/** Whole years on `today` (`YYYY-MM-DD`). */
const yearsOn = (birthDate: string, today: string): number =>
  Number(today.slice(0, 4)) -
  Number(birthDate.slice(0, 4)) -
  (today.slice(5) < birthDate.slice(5) ? 1 : 0);

@Injectable()
export class OnlineRequests {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TODAY_CHANGES_PORT) private readonly today: TodayChangesPort,
  ) {}

  list(member: Member, branchId: string, cursor: string | undefined): Promise<OnlineRequestList> {
    assertDecides(member, branchId);
    const after = pageEndOf(cursor);
    if (after === undefined) {
      throw new RequestValidationError([{ path: 'query.cursor', code: 'invalid_format' }]);
    }
    const now = this.clock.now();
    return this.tenants.read(member.scope, async (tx) => {
      const rows = await tx
        .select()
        .from(appointment)
        .where(
          and(
            waitingIn(branchId, now),
            after === null
              ? undefined
              : sql`(${appointment.decideBy}, ${appointment.id}) > (${after.at.toISOString()}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(asc(appointment.decideBy), asc(appointment.id))
        .limit(PAGE + 1);
      const page = rows.slice(0, PAGE);
      const last = page.at(-1);
      return {
        items: await this.#items(tx, member, branchId, page),
        nextCursor:
          rows.length > PAGE && last?.decideBy
            ? cursorOf({ at: last.decideBy, id: last.id })
            : null,
      };
    });
  }

  count(member: Member, branchId: string): Promise<OnlineRequestsCount> {
    assertDecides(member, branchId);
    const now = this.clock.now();
    return this.tenants.read(member.scope, async (tx) => {
      const waiting = (await waitingRequests(tx, branchId, now)).count;
      return { count: waiting, show: waiting > 0 || (await approvesIn(tx, branchId, now)) };
    });
  }

  async #items(
    tx: Tx,
    { scope, principal }: Member,
    branchId: string,
    rows: readonly AppointmentRow[],
  ): Promise<OnlineRequest[]> {
    if (rows.length === 0) return [];
    const patientIds = [...new Set(rows.map((r) => r.patientId))];
    const charts = await queueCharts(tx, patientIds);
    const { visible } = await chartVisibility(tx, scope, rolesIn(principal, branchId));
    const similar = await similarByChart(tx, patientIds, visible);
    const noShows = await noShowCounts(tx, patientIds);
    // The first appointment of a chart that a booking made is that booking: the clinic knows
    // nothing of its patient yet.
    const firsts = await tx
      .selectDistinctOn([appointment.patientId], { id: appointment.id })
      .from(onlineChart)
      .innerJoin(appointment, eq(appointment.patientId, onlineChart.patientId))
      .where(inArray(onlineChart.patientId, patientIds))
      .orderBy(appointment.patientId, asc(appointment.createdAt), asc(appointment.id));
    const made = new Set(firsts.map((f) => f.id));
    const doctors = await namesByMember(
      tx,
      rows.map((r) => r.memberId),
    );
    const types = await typeRefs(
      tx,
      rows.map((r) => r.typeId),
    );
    const moved = rows.flatMap((r) => (r.moveOfId === null ? [] : [r.moveOfId]));
    const from = new Map(
      moved.length === 0
        ? []
        : (
            await tx
              .select({ id: appointment.id, startsAt: appointment.startsAt })
              .from(appointment)
              .where(inArray(appointment.id, moved))
          ).map((o) => [o.id, o.startsAt.toISOString()] as const),
    );
    const today = todayIn(DEFAULT_TIME_ZONE, this.clock);
    return rows.map((r) => {
      const chart = charts.get(r.patientId);
      const type = types.get(r.typeId);
      if (!chart || !type || r.decideBy === null || (r.source !== 'web' && r.source !== 'app')) {
        throw new Error('a request without its chart, type, end or source');
      }
      return {
        appointmentId: r.id,
        kind: r.moveOfId === null ? 'new' : 'move',
        from: r.moveOfId === null ? null : (from.get(r.moveOfId) ?? null),
        person: {
          patientId: chart.id,
          name: principal.support ? null : chart.displayName,
          sex: chart.sex,
          ageYears: Math.max(0, yearsOn(chart.birthDate, today)),
        },
        doctor: { memberId: r.memberId, name: doctors.get(r.memberId) ?? '' },
        type: { id: type.id, name: type.name },
        startsAt: (r.queueExpectedAt ?? r.startsAt).toISOString(),
        number: r.queueNumber,
        source: r.source,
        at: r.createdAt.toISOString(),
        decideBy: r.decideBy.toISOString(),
        noShows: made.has(r.id) ? null : (noShows.get(r.patientId) ?? 0),
        similar: similar.get(r.patientId) ?? null,
        updatedAt: r.updatedAt.toISOString(),
      };
    });
  }

  accept(member: Member, id: string, input: AcceptOnlineRequest, requestId: string) {
    return this.#answer(member, id, { ...input, requestId }, (of, { row, original }) =>
      original === null ? acceptNew(of, row) : acceptMove(of, row, original),
    );
  }

  decline(member: Member, id: string, input: DeclineOnlineRequest, requestId: string) {
    return this.#answer(member, id, { ...input, requestId }, (of, request) =>
      endRequest(of, request, input.reason),
    );
  }

  async #answer(
    member: Member,
    id: string,
    input: { commandId: string; expectedUpdatedAt: string; requestId: string },
    write: (of: Answering, request: OpenRequest) => Promise<AppointmentRow>,
  ): Promise<AppointmentCard> {
    const { scope } = member;
    const { commandId, requestId } = input;
    let changed: AppointmentRow[] = [];
    const attempt = () =>
      this.tenants.run(scope, async (tx) => {
        changed = [];
        const request = await lockRequest(tx, id);
        if (!request) throw new NotFoundException();
        const { row, original } = request;
        assertDecides(member, row.branchId);
        const now = this.clock.now();
        const done = await answeredBy(tx, request, commandId);
        if (done) return this.#card(tx, done);
        await assertOpen(tx, request, now);
        await assertFresh(tx, row, input.expectedUpdatedAt);
        const written = await write({ tx, scope, now, requestId, commandId }, request);
        changed = [row, ...(original ? [original] : []), written];
        return this.#card(tx, written);
      });
    try {
      const card = await withDeadlockRetry(attempt);
      await this.today.changed(scope, changed);
      return card;
    } catch (err) {
      if (isDeadlock(err)) throw new ApiError(409, 'conflict');
      throw err;
    }
  }

  async #card(tx: Tx, row: AppointmentRow): Promise<AppointmentCard> {
    const [card] = await cardsOf(tx, [row]);
    if (!card) throw new Error('appointment card not built');
    return card;
  }
}
