// What the exception writes and reads share (slice A-04-03 part 2): the item as the screens read
// it (doctor and author names, `inactive`), the overlap rules of criterion 30 (two leaves, or two
// extra shifts, of one doctor: 409 `exception_overlap`; an extra shift over the doctor's shift in
// another branch: 409 `shift_overlap`) and the audit row (kind, ids and dates only).
import type {
  CreateScheduleExceptionRequest,
  ScheduleException,
  UpdateScheduleExceptionRequest,
} from '@shifa/contracts';
import { minutesOf, timeOf } from '@shifa/contracts';
import { branch, membership, scheduleException, type Tx } from '@shifa/db';
import { and, eq, gte, inArray, isNull, lte, ne } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type ExceptionRow, shiftsOf } from './day-plan.ts';
import { blockedOn, type ResolverException, subtract, weekdayOf } from './resolve.ts';
import { auditSetup, memberNamesByUser } from './setup-store.ts';

/** The leaves and closures that may cover `extras` (their doctors, branches and dates). */
async function blockersOf(tx: Tx, extras: readonly ExceptionRow[]): Promise<ExceptionRow[]> {
  if (extras.length === 0) return [];
  const dates = extras.map((e) => e.dateFrom).sort();
  const rows = await tx
    .select()
    .from(scheduleException)
    .where(
      and(
        isNull(scheduleException.removedAt),
        ne(scheduleException.kind, 'extra'),
        lte(scheduleException.dateFrom, dates.at(-1) ?? ''),
        gte(scheduleException.dateTo, dates[0] ?? ''),
      ),
    );
  return rows;
}

/** An extra shift a leave of its doctor or a closure of its branch covers entirely. */
function isInactive(extra: ExceptionRow, blockers: readonly ExceptionRow[]): boolean {
  if (extra.kind !== 'extra' || extra.startMinute === null || extra.endMinute === null) {
    return false;
  }
  const relevant: ResolverException[] = blockers.flatMap((b): ResolverException[] => {
    if (b.kind === 'leave' && b.memberId === extra.memberId) {
      return [
        { kind: 'leave', from: b.dateFrom, to: b.dateTo, start: b.startMinute, end: b.endMinute },
      ];
    }
    if (b.kind === 'closure' && b.branchId === extra.branchId) {
      return [{ kind: 'closure', from: b.dateFrom, to: b.dateTo }];
    }
    return [];
  });
  const left = subtract(
    [{ start: extra.startMinute, end: extra.endMinute }],
    blockedOn(relevant, extra.dateFrom),
  );
  return left.length === 0;
}

/** The row's dates, minutes and details from a request. */
export function rowFields(input: UpdateScheduleExceptionRequest | CreateScheduleExceptionRequest) {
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

/**
 * The items as the list and the forms read them, in the order given; `affected`: the bookings in
 * «مواعيد تحتاج نقلاً» because of each (A-04-05; none when absent).
 */
export async function exceptionViews(
  tx: Tx,
  rows: readonly ExceptionRow[],
  affected: ReadonlyMap<string, number> = new Map(),
): Promise<ScheduleException[]> {
  const memberIds = [...new Set(rows.flatMap((r) => (r.memberId ? [r.memberId] : [])))];
  const doctors =
    memberIds.length === 0
      ? []
      : await tx
          .select({ id: membership.id, name: membership.displayName })
          .from(membership)
          .where(inArray(membership.id, memberIds));
  const doctorNames = new Map(doctors.map((d) => [d.id, d.name]));
  const authors = await memberNamesByUser(
    tx,
    rows.map((r) => r.createdBy),
  );
  const blockers = await blockersOf(
    tx,
    rows.filter((r) => r.kind === 'extra'),
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    branchId: r.branchId,
    memberId: r.memberId,
    doctorName: r.memberId ? (doctorNames.get(r.memberId) ?? null) : null,
    from: r.dateFrom,
    to: r.dateTo,
    startTime: r.startMinute === null ? null : timeOf(r.startMinute),
    endTime: r.endMinute === null ? null : timeOf(r.endMinute),
    mode: r.mode,
    stepMinutes: r.stepMinutes,
    capacity: r.capacity,
    reasonKey: r.reasonKey as ScheduleException['reasonKey'],
    reasonText: r.reasonText,
    inactive: isInactive(r, blockers),
    affectedCount: affected.get(r.id) ?? 0,
    createdByName: authors.get(r.createdBy) ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    removedAt: r.removedAt?.toISOString() ?? null,
  }));
}

/** One item as the forms read it. */
export async function exceptionView(
  tx: Tx,
  row: ExceptionRow,
  affected: ReadonlyMap<string, number> = new Map(),
): Promise<ScheduleException> {
  const [view] = await exceptionViews(tx, [row], affected);
  if (!view) throw new Error('exception not read');
  return view;
}

/** The fields of an exception a write checks: kind, doctor, branch, dates and minutes. */
export interface ExceptionDraft {
  id: string | null;
  kind: ExceptionRow['kind'];
  memberId: string | null;
  branchId: string | null;
  from: string;
  to: string;
  start: number | null;
  end: number | null;
}

const timesMeet = (a: ExceptionDraft, b: ExceptionRow): boolean => {
  if (a.start === null || a.end === null || b.startMinute === null || b.endMinute === null) {
    return true;
  }
  return a.start < b.endMinute && b.startMinute < a.end;
};

/**
 * 409 `exception_overlap` when another leave (for a leave) or extra shift (for an extra shift)
 * of the doctor meets it; 409 `shift_overlap` when an extra shift meets the doctor's resolved
 * shift in another branch on its date.
 */
export async function assertNoOverlap(tx: Tx, draft: ExceptionDraft): Promise<void> {
  if (draft.kind === 'closure' || draft.memberId === null) return;
  const others = await tx
    .select()
    .from(scheduleException)
    .where(
      and(
        isNull(scheduleException.removedAt),
        eq(scheduleException.kind, draft.kind),
        eq(scheduleException.memberId, draft.memberId),
        lte(scheduleException.dateFrom, draft.to),
        gte(scheduleException.dateTo, draft.from),
        draft.id ? ne(scheduleException.id, draft.id) : undefined,
      ),
    );
  if (others.some((o) => timesMeet(draft, o))) throw new ApiError(409, 'exception_overlap');
  const { start, end, memberId } = draft;
  if (draft.kind !== 'extra' || start === null || end === null) return;
  const elsewhere = await tx
    .select({ id: branch.id, name: branch.name, zone: branch.timeZone })
    .from(branch)
    .where(
      and(isNull(branch.archivedAt), draft.branchId ? ne(branch.id, draft.branchId) : undefined),
    );
  for (const other of elsewhere) {
    const shifts = await shiftsOf(tx, memberId, other.id, other.zone, [draft.from]);
    const hit = shifts.find(
      (s) => s.source === 'week' && s.startMinute < end && start < s.endMinute,
    );
    if (!hit) continue;
    throw ApiError.shiftOverlap({
      weekday: weekdayOf(draft.from),
      start: timeOf(start),
      end: timeOf(end),
      otherBranchId: other.id,
      otherBranchName: other.name,
      otherStart: timeOf(hit.startMinute),
      otherEnd: timeOf(hit.endMinute),
    });
  }
}

/** One audit row: kind, dates, doctor and branch ids; never a reason typed. */
export function auditException(
  tx: Tx,
  scope: RequestScope,
  event: 'schedule.exception_created' | 'schedule.exception_edited' | 'schedule.exception_removed',
  row: ExceptionRow,
  requestId: string,
): Promise<void> {
  return auditSetup(tx, scope, event, row.id, requestId, {
    kind: row.kind,
    from: row.dateFrom,
    to: row.dateTo,
    memberId: row.memberId,
    branchId: row.branchId,
  });
}
