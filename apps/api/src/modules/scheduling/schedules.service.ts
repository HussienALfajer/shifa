// Working hours (spec A-04 criteria 4, 5, 7, 20, 26–29; slice A-04-03 part 1; contract rows of
// `A04Hours` and the booking's doctor list). Every call runs in the scope the guard checked
// (TenantDb); the controller decides whether the member sets every doctor's week of the branch
// (`all`) or only their own (`own`: another member's id answers 404, as one not a doctor of the
// branch). A save holds the doctor's lock, so the check against their other branches cannot race.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  BookingDoctorList,
  Schedule,
  ScheduleDoctorList,
  SetScheduleRequest,
} from '@shifa/contracts';
import { minutesOf, NEEDS_MOVING_RULES, type SchedulePreview, timeOf } from '@shifa/contracts';
import { branch, schedule, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { added, BOOKINGS_PORT, type BookingsPort, dryRun } from './bookings-port.ts';
import type { ScheduleReach } from './schedule-access.ts';
import {
  activeSchedule,
  activeSchedules,
  deleteWeeks,
  doctorsOf,
  findBranchRow,
  isDoctorOf,
  lockDoctor,
  memberOfUser,
  otherSchedules,
  type ScheduleRow,
  saveSchedule,
  shiftView,
  weekEnd,
  weekSet,
  weeksOf,
  weekView,
  writeWeek,
} from './schedule-store.ts';
import { assertFresh, auditSetup, nextStamp } from './setup-store.ts';
import { assertWeeksFree, checkedWeek } from './week-check.ts';
import { addDays, todayIn, wallClockOf } from './zone.ts';

const DEFAULTS = { stepMinutes: 15, overbookLimit: 2 } as const;

@Injectable()
export class SchedulesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(BOOKINGS_PORT) private readonly bookings: BookingsPort,
  ) {}

  list(scope: RequestScope, branchId: string): Promise<ScheduleDoctorList> {
    return this.tenants.run(scope, async (tx) => {
      const home = await this.#branch(tx, branchId);
      const today = todayIn(home.timeZone, this.clock);
      const doctors = await doctorsOf(tx, branchId);
      const schedules = await activeSchedules(
        tx,
        branchId,
        doctors.map((d) => d.memberId),
      );
      const weeks = await weeksOf(
        tx,
        [...schedules.values()].map((s) => s.id),
      );
      return {
        timeZone: home.timeZone,
        doctors: doctors.map((d) => {
          const row = schedules.get(d.memberId);
          const set = weekSet(row ? (weeks.get(row.id) ?? []) : [], today);
          const days = new Set(set.current?.shifts.map((s) => s.weekday) ?? []);
          const minutes = (set.current?.shifts ?? []).reduce(
            (sum, s) => sum + s.endMinute - s.startMinute,
            0,
          );
          return {
            memberId: d.memberId,
            name: d.name,
            status: set.pending ? 'scheduled' : set.current ? 'set' : 'unset',
            days: days.size,
            weeklyMinutes: minutes,
            pendingFrom: set.pending?.row.effectiveFrom ?? null,
          };
        }),
      };
    });
  }

  get(
    scope: RequestScope,
    reach: ScheduleReach,
    memberId: string,
    branchId: string,
  ): Promise<Schedule> {
    return this.tenants.run(scope, async (tx) => {
      const home = await this.#branch(tx, branchId);
      await this.#doctor(tx, scope, reach, memberId, branchId);
      return this.#view(tx, home, memberId, await activeSchedule(tx, memberId, branchId));
    });
  }

  set(
    scope: RequestScope,
    reach: ScheduleReach,
    memberId: string,
    input: SetScheduleRequest,
    requestId: string,
  ): Promise<Schedule> {
    return this.tenants.run(scope, async (tx) => {
      const moving = { branchId: input.branchId, memberId };
      const before = await this.bookings.needsMoving(tx, moving);
      const saved = await this.#save(tx, scope, reach, memberId, input, requestId);
      const after = await this.bookings.needsMoving(tx, moving);
      return { ...saved, movedToNeedsMoving: added(before, after).length };
    });
  }

  /**
   * What a save would send to «مواعيد تحتاج نقلاً» (A-04-05, improvement 27): the save's own
   * checks and writes in a savepoint rolled back; the first dates of the moved bookings.
   */
  preview(
    scope: RequestScope,
    reach: ScheduleReach,
    memberId: string,
    input: SetScheduleRequest,
  ): Promise<SchedulePreview> {
    return this.tenants.run(scope, async (tx) => {
      const moving = { branchId: input.branchId, memberId };
      const before = await this.bookings.needsMoving(tx, moving);
      const after = await dryRun(tx, async (sp) => {
        await this.#save(sp, scope, reach, memberId, input, 'preview');
        return this.bookings.needsMoving(sp, moving);
      });
      const zone = (await this.#branch(tx, input.branchId)).timeZone;
      const moved = added(before, after);
      const dates = [...new Set(moved.map((b) => wallClockOf(b.start, zone).date))].sort();
      return {
        affectedCount: moved.length,
        firstDates: dates.slice(0, NEEDS_MOVING_RULES.firstDatesMax),
      };
    });
  }

  async #save(
    tx: Tx,
    scope: RequestScope,
    reach: ScheduleReach,
    memberId: string,
    input: SetScheduleRequest,
    requestId: string,
  ): Promise<Schedule> {
    {
      await lockDoctor(tx, scope.tenantId, memberId);
      const home = await this.#branch(tx, input.branchId);
      await this.#doctor(tx, scope, reach, memberId, input.branchId);
      if (home.archivedAt) throw new ApiError(409, 'branch_archived');
      const today = todayIn(home.timeZone, this.clock);
      const from = input.effectiveFrom ?? today;
      if (from < today) throw dateRefused('body.effectiveFrom');
      const until = input.effectiveUntil;
      if (until !== null && until < from) throw dateRefused('body.effectiveUntil');
      const current = await activeSchedule(tx, memberId, input.branchId, true);
      if (current) await assertFresh(tx, current, input.expectedUpdatedAt ?? '');
      const own = current ? ((await weeksOf(tx, [current.id])).get(current.id) ?? []) : [];
      // The weeks this save replaces: the usual week of the same date and the scheduled change
      // (a later date), or the temporary week not yet ended.
      const replaced = own.filter((w) =>
        until === null
          ? w.row.effectiveUntil === null &&
            (w.row.effectiveFrom === from || (from > today && w.row.effectiveFrom > today))
          : w.row.effectiveUntil !== null && w.row.effectiveUntil >= today,
      );
      // A temporary week replaced after it started keeps its past days (review, non-blocking 5).
      const cut = replaced.filter(
        (w) => w.row.effectiveUntil !== null && w.row.effectiveFrom < today,
      );
      const kept = [
        ...own.filter((w) => !replaced.includes(w)).map(checkedWeek),
        ...cut.map((w) => ({ ...checkedWeek(w), until: addDays(today, -1) })),
      ];
      const shifts = input.shifts.map((s) => ({
        weekday: s.weekday,
        start: minutesOf(s.start),
        end: minutesOf(s.end),
      }));
      // Every remaining week, with the end the change gives it (review B1).
      await assertWeeksFree(
        tx,
        memberId,
        input.branchId,
        [...kept, { from, until, shifts }],
        today,
      );
      const at = nextStamp(this.clock.now(), current?.updatedAt);
      const saved = await saveSchedule(tx, scope, current, { ...input, memberId }, at);
      await deleteWeeks(
        tx,
        replaced.map((w) => w.row.id),
      );
      for (const w of cut) {
        await writeWeek(tx, scope, saved.id, {
          from: w.row.effectiveFrom,
          until: addDays(today, -1),
          shifts: w.shifts.map(shiftView),
        });
      }
      await writeWeek(tx, scope, saved.id, { from, until, shifts: input.shifts });
      // The step and the cap only when they change (security review L3).
      const before = current ?? { stepMinutes: 15, overbookLimit: 2 };
      await auditSetup(tx, scope, 'schedule.changed', saved.id, requestId, {
        memberId,
        branchId: input.branchId,
        effectiveFrom: from,
        effectiveUntil: until,
        ...(input.stepMinutes === before.stepMinutes ? {} : { stepMinutes: input.stepMinutes }),
        ...(input.overbookLimit === before.overbookLimit
          ? {}
          : { overbookLimit: input.overbookLimit }),
      });
      return this.#view(tx, home, memberId, saved);
    }
  }

  cancelPending(
    scope: RequestScope,
    reach: ScheduleReach,
    memberId: string,
    branchId: string,
    expected: string,
    requestId: string,
  ): Promise<void> {
    return this.tenants.run(scope, async (tx) => {
      await lockDoctor(tx, scope.tenantId, memberId);
      const home = await this.#branch(tx, branchId);
      await this.#doctor(tx, scope, reach, memberId, branchId);
      const current = await activeSchedule(tx, memberId, branchId, true);
      if (!current) throw new NotFoundException();
      await assertFresh(tx, current, expected);
      const today = todayIn(home.timeZone, this.clock);
      const weeks = (await weeksOf(tx, [current.id])).get(current.id) ?? [];
      const pending = weekSet(weeks, today).pending;
      if (!pending) throw new NotFoundException();
      // The current week runs on without its end: checked again (review B1).
      const left = weeks.filter((w) => w !== pending).map(checkedWeek);
      await assertWeeksFree(tx, memberId, branchId, left, today);
      await deleteWeeks(tx, [pending.row.id]);
      const at = nextStamp(this.clock.now(), current.updatedAt);
      await tx
        .update(schedule)
        .set({ updatedAt: at, updatedBy: scope.userId })
        .where(eq(schedule.id, current.id));
      await auditSetup(tx, scope, 'schedule.changed', current.id, requestId, {
        memberId,
        branchId,
        effectiveFrom: pending.row.effectiveFrom,
        effectiveUntil: null,
        cancelled: true,
      });
    });
  }

  /** The doctors the booking form offers; `selfOnly`: a doctor booking their own calendar. */
  bookingDoctors(
    scope: RequestScope,
    branchId: string,
    selfOnly: boolean,
  ): Promise<BookingDoctorList> {
    return this.tenants.run(scope, async (tx) => {
      const home = await this.#branch(tx, branchId);
      const today = todayIn(home.timeZone, this.clock);
      let doctors = await doctorsOf(tx, branchId);
      if (selfOnly) {
        const self = await memberOfUser(tx, scope.userId);
        doctors = doctors.filter((d) => d.memberId === self);
      }
      const schedules = await activeSchedules(
        tx,
        branchId,
        doctors.map((d) => d.memberId),
      );
      const weeks = await weeksOf(
        tx,
        [...schedules.values()].map((s) => s.id),
      );
      return {
        doctors: doctors.map((d) => {
          const row = schedules.get(d.memberId);
          const list = row ? (weeks.get(row.id) ?? []) : [];
          const rows = list.map((w) => w.row);
          // Some week in effect today or later holds a shift (a replaced week ends before the
          // next one: review, non-blocking 1).
          const hasSchedule = list.some(
            (w) => w.shifts.length > 0 && (weekEnd(w.row, rows, addDays) ?? '9999-12-31') >= today,
          );
          return { memberId: d.memberId, name: d.name, hasSchedule };
        }),
      };
    });
  }

  async #branch(tx: Tx, id: string): Promise<typeof branch.$inferSelect> {
    const row = await findBranchRow(tx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** 404 unless `memberId` is a doctor of the branch (and the member's own for `own`). */
  async #doctor(
    tx: Tx,
    scope: RequestScope,
    reach: ScheduleReach,
    memberId: string,
    branchId: string,
  ): Promise<void> {
    if (reach === 'own' && (await memberOfUser(tx, scope.userId)) !== memberId) {
      throw new NotFoundException();
    }
    if (!(await isDoctorOf(tx, memberId, branchId))) throw new NotFoundException();
  }

  async #view(
    tx: Tx,
    home: typeof branch.$inferSelect,
    memberId: string,
    row: ScheduleRow | undefined,
  ): Promise<Schedule> {
    const today = todayIn(home.timeZone, this.clock);
    const set = weekSet(row ? ((await weeksOf(tx, [row.id])).get(row.id) ?? []) : [], today);
    const others = await otherSchedules(tx, memberId, home.id);
    const otherWeeks = await weeksOf(
      tx,
      others.map((o) => o.schedule.id),
    );
    return {
      memberId,
      branchId: home.id,
      timeZone: home.timeZone,
      stepMinutes: row?.stepMinutes ?? DEFAULTS.stepMinutes,
      overbookLimit: row?.overbookLimit ?? DEFAULTS.overbookLimit,
      current: weekView(set.current),
      pending: weekView(set.pending),
      temporary: weekView(set.temporary),
      otherBranches: others.flatMap(({ schedule: other, branchName }) => {
        const current = weekSet(otherWeeks.get(other.id) ?? [], today).current;
        if (!current || current.shifts.length === 0) return [];
        const shifts = current.shifts.map((s) => ({
          weekday: s.weekday,
          start: timeOf(s.startMinute),
          end: timeOf(s.endMinute),
        }));
        return [{ branchId: other.branchId, branchName, shifts }];
      }),
      updatedAt: row?.updatedAt.toISOString() ?? null,
    };
  }
}

const dateRefused = (path: string) =>
  new RequestValidationError([{ path, code: 'custom', reason: 'effective_date' }]);
