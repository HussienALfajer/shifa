// Leave, extra shifts and closures (spec A-04 criteria 6, 7, 20, 30; slice A-04-03 part 2;
// contract rows of `A04Exceptions`) and a doctor's resolved shifts. Every call runs in the scope
// the guard checked (TenantDb). Access per branch (schedule-access.ts): `all` sets every doctor's
// leave and extra shifts and the closures; `own` only the member's own leave and extra shifts
// (another doctor's: 404; a closure: 403) and reads the branch's closures. A leave holds in every
// branch, so its edit is the doctor's own, or a manager's in a branch where they are a doctor.
// Writes on a doctor hold the doctor's lock (the overlap checks cannot race).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CreateScheduleExceptionRequest,
  ResolvedShiftList,
  ScheduleException,
  ScheduleExceptionList,
  UpdateScheduleExceptionRequest,
} from '@shifa/contracts';
import { EXCEPTION_RULES, exceptionIssues, minutesOf, timeOf } from '@shifa/contracts';
import { branch, roleAssignment, scheduleException, type Tx } from '@shifa/db';
import { and, asc, desc, eq, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type ExceptionRow, shiftsOf } from './day-plan.ts';
import {
  assertNoOverlap,
  auditException,
  exceptionView,
  exceptionViews,
} from './exception-store.ts';
import { datesBetween } from './resolve.ts';
import { managesAny, ownsAnywhere, reachIn, type ScheduleAccess } from './schedule-access.ts';
import {
  doctorsOf,
  findBranchRow,
  isDoctorOf,
  lockDoctor,
  memberOfUser,
} from './schedule-store.ts';
import { assertFresh, nextStamp } from './setup-store.ts';
import { DEFAULT_TIME_ZONE, todayIn } from './zone.ts';

type BranchRow = typeof branch.$inferSelect;

/** No member: a uuid no row holds (a member without a membership row reads nothing). */
const NIL = '00000000-0000-0000-0000-000000000000';

const refused = (path: string, reason: string) =>
  new RequestValidationError([{ path, code: 'custom', reason: reason as 'range' }]);

@Injectable()
export class ExceptionsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  list(
    scope: RequestScope,
    access: ScheduleAccess,
    query: {
      branchId: string;
      when: 'upcoming' | 'past';
      kind?: ExceptionRow['kind'] | undefined;
      doctorId?: string | undefined;
      page: number;
    },
  ): Promise<ScheduleExceptionList> {
    const reach = reachIn(access, query.branchId);
    return this.tenants.run(scope, async (tx) => {
      const home = await this.#branch(tx, query.branchId);
      const today = todayIn(home.timeZone, this.clock);
      const self = reach === 'own' ? await memberOfUser(tx, scope.userId) : null;
      const doctors = (await doctorsOf(tx, home.id)).map((d) => d.memberId);
      const t = scheduleException;
      const where = and(
        isNull(t.removedAt),
        query.when === 'past' ? lt(t.dateTo, today) : gte(t.dateTo, today),
        query.kind ? eq(t.kind, query.kind) : undefined,
        query.doctorId ? eq(t.memberId, query.doctorId) : undefined,
        or(
          and(eq(t.kind, 'closure'), eq(t.branchId, home.id)),
          and(eq(t.kind, 'extra'), eq(t.branchId, home.id)),
          doctors.length > 0 ? and(eq(t.kind, 'leave'), inArray(t.memberId, doctors)) : undefined,
        ),
        reach === 'own' ? or(eq(t.kind, 'closure'), eq(t.memberId, self ?? NIL)) : undefined,
      );
      const order =
        query.when === 'past'
          ? [desc(t.dateFrom), desc(t.startMinute), desc(t.id)]
          : [asc(t.dateFrom), asc(t.startMinute), asc(t.id)];
      const rows = await tx
        .select()
        .from(t)
        .where(where)
        .orderBy(...order)
        .limit(EXCEPTION_RULES.pageSize)
        .offset((query.page - 1) * EXCEPTION_RULES.pageSize);
      const [count] = await tx.select({ n: sql<number>`count(*)::int` }).from(t).where(where);
      return {
        timeZone: home.timeZone,
        items: await exceptionViews(tx, rows),
        total: count?.n ?? 0,
      };
    });
  }

  create(
    scope: RequestScope,
    access: ScheduleAccess,
    input: CreateScheduleExceptionRequest,
    requestId: string,
  ): Promise<ScheduleException> {
    const reach = reachIn(access, input.branchId);
    if (input.kind === 'closure' && reach !== 'all') throw new ApiError(403, 'forbidden');
    return this.tenants.run(scope, async (tx) => {
      const home = await this.#branch(tx, input.branchId);
      if (home.archivedAt) throw new ApiError(409, 'branch_archived');
      const memberId = input.kind === 'closure' ? null : input.memberId;
      if (memberId !== null) {
        if (reach === 'own' && (await memberOfUser(tx, scope.userId)) !== memberId) {
          throw new NotFoundException();
        }
        if (!(await isDoctorOf(tx, memberId, home.id))) throw new NotFoundException();
        if (input.kind === 'leave') await this.#assertLeaveReach(tx, scope, access, memberId);
        await lockDoctor(tx, scope.tenantId, memberId);
      }
      // Nothing starts in the past (review, non-blocking 4); «غياب طارئ اليوم» starts today.
      if (input.from < todayIn(home.timeZone, this.clock)) {
        throw refused('body.from', 'effective_date');
      }
      const fields = rowFields(input);
      await assertNoOverlap(tx, {
        id: null,
        kind: input.kind,
        memberId,
        branchId: input.kind === 'leave' ? null : home.id,
        from: input.from,
        to: input.to,
        start: fields.startMinute,
        end: fields.endMinute,
      });
      const at = this.clock.now();
      const [row] = await tx
        .insert(scheduleException)
        .values({
          ...fields,
          tenantId: scope.tenantId,
          kind: input.kind,
          memberId,
          branchId: input.kind === 'leave' ? null : home.id,
          createdBy: scope.userId,
          updatedBy: scope.userId,
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!row) throw new Error('exception not written');
      await auditException(tx, scope, 'schedule.exception_created', row, requestId);
      return exceptionView(tx, row);
    });
  }

  update(
    scope: RequestScope,
    access: ScheduleAccess,
    id: string,
    input: UpdateScheduleExceptionRequest,
    requestId: string,
  ): Promise<ScheduleException> {
    return this.tenants.run(scope, async (tx) => {
      const current = await this.#writable(tx, scope, access, id, input.expectedUpdatedAt);
      const issues = exceptionIssues(input, current.row.kind);
      if (issues.length > 0) {
        throw new RequestValidationError(
          issues.map((i) => ({
            path: `body.${i.path}`,
            code: 'custom',
            ...(i.reason ? { reason: i.reason as 'range' } : {}),
          })),
        );
      }
      if (input.to < current.today) throw refused('body.to', 'effective_date');
      if (input.from !== current.row.dateFrom && input.from < current.today) {
        throw refused('body.from', 'effective_date');
      }
      const fields = rowFields(input);
      await assertNoOverlap(tx, {
        id,
        kind: current.row.kind,
        memberId: current.row.memberId,
        branchId: current.row.branchId,
        from: input.from,
        to: input.to,
        start: fields.startMinute,
        end: fields.endMinute,
      });
      const [row] = await tx
        .update(scheduleException)
        .set({
          ...fields,
          updatedBy: scope.userId,
          updatedAt: nextStamp(this.clock.now(), current.row.updatedAt),
        })
        .where(eq(scheduleException.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await auditException(tx, scope, 'schedule.exception_edited', row, requestId);
      return exceptionView(tx, row);
    });
  }

  remove(
    scope: RequestScope,
    access: ScheduleAccess,
    id: string,
    expected: string,
    requestId: string,
  ): Promise<ScheduleException> {
    return this.tenants.run(scope, async (tx) => {
      const current = await this.#writable(tx, scope, access, id, expected);
      const at = nextStamp(this.clock.now(), current.row.updatedAt);
      const [row] = await tx
        .update(scheduleException)
        .set({ removedAt: at, updatedBy: scope.userId, updatedAt: at })
        .where(eq(scheduleException.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await auditException(tx, scope, 'schedule.exception_removed', row, requestId);
      return exceptionView(tx, row);
    });
  }

  /** The doctor's resolved shifts in the branch, at most 31 dates (reason `range`). */
  shifts(
    scope: RequestScope,
    access: ScheduleAccess,
    query: { branchId: string; doctorId: string; from: string; to: string },
  ): Promise<ResolvedShiftList> {
    const reach = reachIn(access, query.branchId);
    const dates = datesBetween(query.from, query.to);
    if (dates === null) throw refused('query.to', 'range');
    return this.tenants.run(scope, async (tx) => {
      const home = await this.#branch(tx, query.branchId);
      if (reach === 'own' && (await memberOfUser(tx, scope.userId)) !== query.doctorId) {
        throw new NotFoundException();
      }
      if (!(await isDoctorOf(tx, query.doctorId, home.id))) throw new NotFoundException();
      const shifts = await shiftsOf(tx, query.doctorId, home.id, home.timeZone, dates);
      return {
        timeZone: home.timeZone,
        shifts: shifts.map((s) => ({
          date: s.date,
          start: s.start.toISOString(),
          end: s.end.toISOString(),
          startTime: timeOf(s.startMinute),
          endTime: timeOf(s.endMinute),
          mode: s.mode,
          stepMinutes: s.stepMinutes,
          capacity: s.capacity,
          source: s.source,
        })),
      };
    });
  }

  async #branch(tx: Tx, id: string): Promise<BranchRow> {
    const row = await findBranchRow(tx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /**
   * The exception, if the member may change it (404 otherwise; 403 for a closure outside their
   * reach), not ended (409 `exception_past`) and unchanged since `expected` (409 `stale`).
   */
  async #writable(
    tx: Tx,
    scope: RequestScope,
    access: ScheduleAccess,
    id: string,
    expected: string,
  ): Promise<{ row: ExceptionRow; today: string }> {
    // Neither key anywhere (the assistant): refused before any row is read.
    if (!ownsAnywhere(access) && access.all?.size === 0) throw new ApiError(403, 'forbidden');
    const [row] = await tx
      .select()
      .from(scheduleException)
      .where(and(eq(scheduleException.id, id), isNull(scheduleException.removedAt)))
      .for('update');
    if (!row) throw new NotFoundException();
    if (row.kind === 'leave') {
      if (row.memberId === null) throw new NotFoundException();
      await this.#assertLeaveReach(tx, scope, access, row.memberId);
    } else {
      const reach = reachIn(access, row.branchId ?? '');
      if (row.kind === 'closure' && reach !== 'all') throw new ApiError(403, 'forbidden');
      if (reach === 'own' && (await memberOfUser(tx, scope.userId)) !== row.memberId) {
        throw new NotFoundException();
      }
    }
    if (row.memberId) await lockDoctor(tx, scope.tenantId, row.memberId);
    const zone = row.branchId ? (await findBranchRow(tx, row.branchId))?.timeZone : undefined;
    // A leave holds in every branch: the default zone tells when it ended.
    const today = todayIn(zone ?? DEFAULT_TIME_ZONE, this.clock);
    if (row.dateTo < today) throw new ApiError(409, 'exception_past');
    await assertFresh(tx, row, expected);
    return { row, today };
  }

  /**
   * A leave holds in every branch, so it is the doctor's own, or set by a manager of every active
   * branch where the doctor works: a clinic-wide doctor's by a clinic-wide manager (security
   * review M1). A manager of only some of them: 403 `branch_not_held`; anyone else: 404.
   */
  async #assertLeaveReach(
    tx: Tx,
    scope: RequestScope,
    access: ScheduleAccess,
    memberId: string,
  ): Promise<void> {
    if (ownsAnywhere(access) && (await memberOfUser(tx, scope.userId)) === memberId) return;
    if (access.all === null) return;
    const roles = await tx
      .select({ branchId: roleAssignment.branchId })
      .from(roleAssignment)
      .leftJoin(branch, eq(branch.id, roleAssignment.branchId))
      .where(
        and(
          eq(roleAssignment.membershipId, memberId),
          eq(roleAssignment.role, 'doctor'),
          isNull(branch.archivedAt),
        ),
      );
    const clinicWide = roles.some((r) => r.branchId === null);
    const branches = roles.flatMap((r) => (r.branchId ? [r.branchId] : []));
    const every = !clinicWide && branches.length > 0 && branches.every((b) => access.all?.has(b));
    if (every) return;
    if (clinicWide ? access.all.size > 0 : managesAny(access, branches)) {
      throw new ApiError(403, 'branch_not_held');
    }
    throw new NotFoundException();
  }
}

/** The row's dates, minutes and details from a request. */
function rowFields(input: UpdateScheduleExceptionRequest | CreateScheduleExceptionRequest) {
  return {
    dateFrom: input.from,
    dateTo: input.to,
    startMinute: input.startTime === null ? null : minutesOf(input.startTime),
    endMinute: input.endTime === null ? null : minutesOf(input.endTime),
    mode: input.mode,
    stepMinutes: input.stepMinutes,
    capacity: input.capacity,
    reasonKey: input.reasonKey,
    reasonText: input.reasonText?.trim() ?? null,
  };
}
