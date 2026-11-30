// `GET /scheduling/free-time` (spec A-04 criteria 8, 9, 26, 32; slice A-04-04): a doctor's free
// starts for a type and their queue occurrences in a branch, per date of the range (≤ 31), with
// each shift's overbookings and the doctor's cap; `nextFreeDate` when the range has no free start;
// `earliest`, the first free slot start from now within 31 days. Computed in one transaction,
// stored nowhere; the answer carries no patient data.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type FreeTime, type FreeTimeDay, timeOf } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import {
  addDays,
  type BookingType,
  bookingBranch,
  bookingType,
  datesBetween,
  overbookLimitOf,
  RESOLVE_MAX_DAYS,
  type ResolvedShift,
  shiftsOf,
  todayIn,
  typeListsRooms,
} from '../scheduling/index.ts';
import {
  activeByOccurrence,
  doctorBusy,
  lastNumbers,
  occurrenceKey,
  overbookedIn,
  roomBusy,
} from './appointment-store.ts';
import { assertCalendar, assertOverbook, bookingReach, overbookReach } from './booking-access.ts';
import { expectedAt, type SlotStart, slotStarts } from './free-time.ts';

export interface FreeTimeRequest {
  branchId: string;
  doctorId: string;
  typeId: string;
  from: string;
  to: string;
  includeTaken?: boolean | undefined;
}

/** What one computation needs besides the dates. */
interface Context {
  tx: Tx;
  doctorId: string;
  branchId: string;
  zone: string;
  type: BookingType;
  needsRoom: boolean;
  now: Date;
}

interface Computed {
  shifts: ResolvedShift[];
  slots: SlotStart[];
  /** The last number given per occurrence. */
  counters: Map<string, number>;
  /** Places taken per occurrence: active, not overbooked bookings (OD-161). */
  places: Map<string, number>;
}

/** A queue occurrence still open (not ended) and not full. */
const openQueue = (s: ResolvedShift, places: Map<string, number>, now: Date): boolean =>
  s.mode === 'queue' &&
  s.end.getTime() > now.getTime() &&
  (places.get(occurrenceKey(s.date, s.startMinute)) ?? 0) < (s.capacity ?? 0);

@Injectable()
export class FreeTimeService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  freeTime(
    scope: RequestScope,
    permissions: PermissionCheck,
    principal: Principal,
    query: FreeTimeRequest,
  ): Promise<FreeTime> {
    const reach = bookingReach(permissions, principal, query.branchId);
    const includeTaken = query.includeTaken === true;
    // Taken starts are for overbooking: the key in the asked branch (security review M1).
    const overbook = includeTaken
      ? overbookReach(permissions, principal, query.branchId, reach)
      : null;
    const dates = datesBetween(query.from, query.to);
    if (!dates) {
      throw new RequestValidationError([{ path: 'query.to', code: 'custom', reason: 'range' }]);
    }
    return this.tenants.run(scope, async (tx) => {
      const branch = await bookingBranch(tx, query.branchId);
      if (!branch) throw new NotFoundException();
      await assertCalendar(tx, reach, scope.userId, query.doctorId);
      if (overbook) await assertOverbook(tx, overbook, scope.userId, query.doctorId);
      const type = await bookingType(tx, query.typeId, query.doctorId, query.branchId);
      if (!type?.offered) {
        throw new RequestValidationError([
          { path: 'query.typeId', code: 'custom', reason: 'not_offered' },
        ]);
      }
      const ctx: Context = {
        tx,
        doctorId: query.doctorId,
        branchId: query.branchId,
        zone: branch.timeZone,
        type,
        needsRoom: type.roomIds.length > 0 || (await typeListsRooms(tx, type.id)),
        now: this.clock.now(),
      };
      const asked = await this.#compute(ctx, dates);
      const limit = await overbookLimitOf(tx, query.doctorId, query.branchId);
      const days: FreeTimeDay[] = [];
      for (const date of dates) days.push(await this.#day(ctx, asked, date, limit, includeTaken));
      const anyFree =
        asked.slots.some((s) => s.free) ||
        asked.shifts.some((s) => openQueue(s, asked.places, ctx.now));
      const nextFreeDate = anyFree ? null : await this.#nextFreeDate(ctx, query.to);
      return {
        timeZone: branch.timeZone,
        days,
        nextFreeDate,
        earliest: await this.#earliest(ctx),
      };
    });
  }

  /**
   * The first free time from now within 31 days with the same doctor and type in the branch
   * (A-04-05, «نقل إلى …», improvement 19): a free slot start with its first free room, or for a
   * queue booking the first open queue occurrence's start; null when none or the type is no longer
   * offered. In the caller's transaction.
   */
  async nearest(
    tx: Tx,
    at: { doctorId: string; branchId: string; typeId: string; zone: string; queue: boolean },
  ): Promise<{ start: Date; roomId: string | null } | null> {
    const type = await bookingType(tx, at.typeId, at.doctorId, at.branchId);
    if (!type?.offered) return null;
    const ctx: Context = {
      tx,
      doctorId: at.doctorId,
      branchId: at.branchId,
      zone: at.zone,
      type,
      needsRoom: type.roomIds.length > 0 || (await typeListsRooms(tx, type.id)),
      now: this.clock.now(),
    };
    const today = todayIn(ctx.zone, { now: () => ctx.now });
    const dates = Array.from({ length: RESOLVE_MAX_DAYS }, (_, i) => addDays(today, i));
    const computed = await this.#compute(ctx, dates);
    if (at.queue) {
      const open = computed.shifts.find((s) => openQueue(s, computed.places, ctx.now));
      return open ? { start: open.start, roomId: null } : null;
    }
    const slot = computed.slots.find((s) => s.free);
    return slot ? { start: slot.start, roomId: slot.freeRoomIds[0] ?? null } : null;
  }

  /** Shifts, starts (free or taken) and queue counters of `dates`. */
  async #compute(ctx: Context, dates: readonly string[]): Promise<Computed> {
    const shifts = await shiftsOf(ctx.tx, ctx.doctorId, ctx.branchId, ctx.zone, dates);
    const first = shifts[0];
    if (!first) return { shifts, slots: [], counters: new Map(), places: new Map() };
    const from = first.start;
    const to = new Date(Math.max(...shifts.map((s) => s.end.getTime())));
    const starts = slotStarts({
      shifts,
      durationMinutes: ctx.type.durationMinutes,
      bufferMinutes: ctx.type.bufferMinutes,
      roomIds: ctx.type.roomIds,
      doctorBusy: await doctorBusy(ctx.tx, ctx.doctorId, from, to),
      roomBusy: await roomBusy(ctx.tx, ctx.type.roomIds, from, to),
      now: ctx.now,
    });
    // A type whose rooms are all elsewhere or archived has no free room here.
    const slots = starts.map((s) => ({
      ...s,
      free: s.free && (!ctx.needsRoom || s.freeRoomIds.length > 0),
    }));
    const counters = await lastNumbers(ctx.tx, ctx.doctorId, ctx.branchId, dates);
    const places = await activeByOccurrence(ctx.tx, ctx.doctorId, ctx.branchId, dates);
    return { shifts, slots, counters, places };
  }

  async #day(
    ctx: Context,
    computed: Computed,
    date: string,
    limit: number,
    includeTaken: boolean,
  ): Promise<FreeTimeDay> {
    const shifts = computed.shifts.filter((s) => s.date === date);
    const shiftViews = [];
    for (const s of shifts) {
      shiftViews.push({
        shiftId: timeOf(s.startMinute),
        start: timeOf(s.startMinute),
        end: timeOf(s.endMinute),
        mode: s.mode,
        overbookUsed: await overbookedIn(ctx.tx, ctx.doctorId, ctx.branchId, s),
        overbookLimit: limit,
      });
    }
    const slots = computed.slots
      .filter((s) => s.date === date && (includeTaken || s.free))
      .map((s) => ({
        start: s.start.toISOString(),
        shiftId: timeOf(s.shiftStartMinute),
        freeRoomIds: s.freeRoomIds,
        ...(includeTaken ? { taken: !s.free } : {}),
      }));
    const queues = shifts
      .filter((s) => s.mode === 'queue' && s.end.getTime() > ctx.now.getTime())
      .map((s) => {
        const key = occurrenceKey(s.date, s.startMinute);
        // Places taken (OD-161); the next number follows the last given, never reused.
        const taken = computed.places.get(key) ?? 0;
        const capacity = s.capacity ?? 1;
        return {
          shiftId: timeOf(s.startMinute),
          date,
          start: timeOf(s.startMinute),
          end: timeOf(s.endMinute),
          capacity,
          taken,
          nextNumber: (computed.counters.get(key) ?? 0) + 1,
          nextExpectedAt: expectedAt(s, capacity, taken + 1).toISOString(),
        };
      });
    return { date, shifts: shiftViews, slots, queues };
  }

  /** The first date after `to`, within 31 days, with a free slot or an open queue. */
  async #nextFreeDate(ctx: Context, to: string): Promise<string | null> {
    const dates = Array.from({ length: RESOLVE_MAX_DAYS }, (_, i) => addDays(to, i + 1));
    const later = await this.#compute(ctx, dates);
    const free = [
      ...later.slots.filter((s) => s.free).map((s) => s.date),
      ...later.shifts.filter((s) => openQueue(s, later.places, ctx.now)).map((s) => s.date),
    ].sort();
    return free[0] ?? null;
  }

  /** The first free slot start from now, within 31 days. */
  async #earliest(ctx: Context): Promise<string | null> {
    const today = todayIn(ctx.zone, { now: () => ctx.now });
    const dates = Array.from({ length: RESOLVE_MAX_DAYS }, (_, i) => addDays(today, i));
    const { slots } = await this.#compute(ctx, dates);
    return slots.find((s) => s.free)?.start.toISOString() ?? null;
  }
}
