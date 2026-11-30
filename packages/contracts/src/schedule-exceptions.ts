// Leave, extra shifts and branch closures (spec A-04 criteria 6, 7, 30; slice A-04-03 part 2;
// screen contract rows of `A04Exceptions`) and a doctor's resolved shifts (the day resolver).
// Dates are ISO dates and times wall-clock `HH:mm` of the branch's zone. Shape rules answer 400
// `validation_failed` with a reason (`range`: dates or times out of order, hours on more than
// one day, an extra shift over more than one day; `capacity_range`); a date already passed is
// `effective_date` (the server knows today). Reasons are keys; a closure's «أخرى» takes a short
// text, for the team only (never in audit or logs).
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { minutesOf, SCHEDULE_RULES, ShiftMode, WallTime } from './schedules.ts';

export const ExceptionKind = z.enum(['leave', 'extra', 'closure']).meta({ id: 'ExceptionKind' });
export type ExceptionKind = z.infer<typeof ExceptionKind>;

/** «سفر», «مرض», «ظرف شخصي», «مؤتمر», «أخرى» (criterion 30). */
export const LEAVE_REASON_KEYS = ['travel', 'sick', 'personal', 'conference', 'other'] as const;
/** «عطلة رسمية», «انقطاع الكهرباء», «صيانة», «أخرى». */
export const CLOSURE_REASON_KEYS = ['holiday', 'power', 'maintenance', 'other'] as const;
export const ExceptionReasonKey = z
  .enum(['travel', 'sick', 'personal', 'conference', 'holiday', 'power', 'maintenance', 'other'])
  .meta({ id: 'ExceptionReasonKey' });

/** `upcoming`: not ended (to today or later); `past`: ended. */
export const ExceptionWhen = z.enum(['upcoming', 'past']).meta({ id: 'ExceptionWhen' });

export const EXCEPTION_RULES = {
  /** The longest leave or closure, in days. */
  daysMax: 366,
  reasonTextMax: 80,
  pageSize: 50,
} as const;

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const realDate = (day: string): boolean => {
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
};
const Day = z.string().regex(DATE).refine(realDate);
const Stamp = z.iso.datetime();

/** A leave, an extra shift or a closure as the list and the forms read it. */
export const ScheduleException = z
  .object({
    id: z.uuid(),
    kind: ExceptionKind,
    /** The extra shift's or closure's branch; null for leave (every branch). */
    branchId: z.uuid().nullable(),
    /** The doctor (leave, extra); null for a closure. */
    memberId: z.uuid().nullable(),
    doctorName: z.string().nullable(),
    from: Day,
    to: Day,
    /** null: whole days. */
    startTime: WallTime.nullable(),
    endTime: WallTime.nullable(),
    mode: ShiftMode.nullable(),
    stepMinutes: z.int().nullable(),
    capacity: z.int().nullable(),
    reasonKey: ExceptionReasonKey.nullable(),
    reasonText: z.string().nullable(),
    /** An extra shift that a leave or closure covers: saved, not opened (criterion 30). */
    inactive: z.boolean(),
    /** Bookings of the branch in «مواعيد تحتاج نقلاً» because of it (A-04-05). */
    affectedCount: z.int().min(0),
    /** On an add's or edit's answer: the bookings it sent there (A-04-05). */
    movedToNeedsMoving: z.int().min(0).optional(),
    /** On an edit's or removal's answer: the bookings that left the list (A-04-05). */
    returnedFromNeedsMoving: z.int().min(0).optional(),
    createdByName: z.string().nullable(),
    createdAt: Stamp,
    updatedAt: Stamp,
    removedAt: Stamp.nullable(),
  })
  .meta({ id: 'ScheduleException' });
export type ScheduleException = z.infer<typeof ScheduleException>;

export const ScheduleExceptionList = z
  .object({ timeZone: z.string(), items: z.array(ScheduleException), total: z.int().min(0) })
  .meta({ id: 'ScheduleExceptionList' });
export type ScheduleExceptionList = z.infer<typeof ScheduleExceptionList>;

export const ScheduleExceptionListQuery = z
  .object({
    branchId: z.uuid(),
    when: ExceptionWhen.default('upcoming'),
    kind: ExceptionKind.optional(),
    doctorId: z.uuid().optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
  })
  .meta({ id: 'ScheduleExceptionListQuery' });

interface Shape {
  kind?: ExceptionKind;
  memberId?: string | null;
  from: string;
  to: string;
  startTime: string | null;
  endTime: string | null;
  mode: ShiftMode | null;
  stepMinutes: number | null;
  capacity: number | null;
  reasonKey: string | null;
  reasonText: string | null;
}

type Ctx = z.core.$RefinementCtx<Shape>;

function issue(ctx: Ctx, path: string, reason?: string): void {
  ctx.addIssue({ code: 'custom', path: [path], ...(reason ? { params: { reason } } : {}) });
}

const DAY_MS = 86_400_000;

/** The rules of each kind (criterion 30), with the reasons of the screen contract. */
function checkException(value: Shape, ctx: Ctx, kind: ExceptionKind): void {
  if (value.to < value.from) issue(ctx, 'to', 'range');
  else if ((Date.parse(value.to) - Date.parse(value.from)) / DAY_MS >= EXCEPTION_RULES.daysMax) {
    issue(ctx, 'to', 'range');
  }
  const timed = value.startTime !== null || value.endTime !== null;
  if (timed) {
    if (value.startTime === null || value.endTime === null) issue(ctx, 'startTime', 'range');
    else {
      const start = minutesOf(value.startTime);
      const end = minutesOf(value.endTime);
      if (end <= start || end > SCHEDULE_RULES.dayMinutes) issue(ctx, 'endTime', 'range');
    }
    if (value.to !== value.from) issue(ctx, 'to', 'range');
  }
  if (kind === 'extra') {
    if (!timed) issue(ctx, 'startTime', 'range');
    if (value.to !== value.from) issue(ctx, 'to', 'range');
    if (value.mode === null) issue(ctx, 'mode');
    const steps = SCHEDULE_RULES.steps as readonly number[];
    if (value.mode === 'slot') {
      if (value.stepMinutes !== null && !steps.includes(value.stepMinutes)) {
        issue(ctx, 'stepMinutes');
      }
      if (value.capacity !== null) issue(ctx, 'capacity', 'capacity_range');
    }
    if (value.mode === 'queue') {
      const c = value.capacity;
      if (c === null || c < SCHEDULE_RULES.capacityMin || c > SCHEDULE_RULES.capacityMax) {
        issue(ctx, 'capacity', 'capacity_range');
      }
      if (value.stepMinutes !== null) issue(ctx, 'stepMinutes');
    }
    if (value.reasonKey !== null || value.reasonText !== null) issue(ctx, 'reasonKey');
    return;
  }
  if (value.mode !== null || value.stepMinutes !== null || value.capacity !== null) {
    issue(ctx, 'mode');
  }
  const keys: readonly string[] = kind === 'leave' ? LEAVE_REASON_KEYS : CLOSURE_REASON_KEYS;
  if (value.reasonKey === null || !keys.includes(value.reasonKey)) issue(ctx, 'reasonKey');
  if (kind === 'closure') {
    if (timed) issue(ctx, 'startTime', 'range');
    const text = value.reasonText?.trim() ?? '';
    const wantsText = value.reasonKey === 'other';
    if (wantsText !== text.length > 0 || text.length > EXCEPTION_RULES.reasonTextMax) {
      issue(ctx, 'reasonText');
    }
  } else if (value.reasonText !== null) issue(ctx, 'reasonText');
}

const fields = {
  from: Day,
  to: Day,
  startTime: WallTime.nullable(),
  endTime: WallTime.nullable(),
  mode: ShiftMode.nullable(),
  stepMinutes: z.int().nullable(),
  capacity: z.int().nullable(),
  reasonKey: z.string().max(20).nullable(),
  reasonText: z.string().max(200).nullable(),
};

/**
 * Add an exception (criterion 6). `branchId`: the branch the screen works in (an extra shift's
 * and a closure's branch; for leave, the branch whose access is checked, leave holding in every
 * branch). `memberId`: the doctor (null for a closure).
 */
export const CreateScheduleExceptionRequest = z
  .object({ branchId: z.uuid(), kind: ExceptionKind, memberId: z.uuid().nullable(), ...fields })
  .superRefine((value, ctx) => {
    if ((value.kind === 'closure') !== (value.memberId === null)) issue(ctx, 'memberId');
    checkException(value, ctx, value.kind);
  })
  .meta({ id: 'CreateScheduleExceptionRequest' });
export type CreateScheduleExceptionRequest = z.infer<typeof CreateScheduleExceptionRequest>;

/** Edit an exception: its dates, times and details (the kind, doctor and branch stay). */
export const UpdateScheduleExceptionRequest = z
  .object({ ...fields, expectedUpdatedAt: Stamp })
  .meta({ id: 'UpdateScheduleExceptionRequest' });
export type UpdateScheduleExceptionRequest = z.infer<typeof UpdateScheduleExceptionRequest>;

/** The kind's rules for an edit (the kind is the stored row's). */
export function exceptionIssues(
  value: Shape,
  kind: ExceptionKind,
): { path: string; reason?: string }[] {
  const found: { path: string; reason?: string }[] = [];
  const ctx = {
    addIssue: (i: { path?: PropertyKey[]; params?: { reason?: string } }) => {
      found.push({
        path: String(i.path?.[0] ?? ''),
        ...(i.params?.reason ? { reason: i.params.reason } : {}),
      });
    },
  } as unknown as Ctx;
  checkException(value, ctx, kind);
  return found;
}

export const ScheduleExceptionParams = z
  .object({ id: z.uuid() })
  .meta({ id: 'ScheduleExceptionParams' });

export const RemoveScheduleExceptionQuery = z
  .object({ expectedUpdatedAt: Stamp })
  .meta({ id: 'RemoveScheduleExceptionQuery' });

/** One shift of a date after the week and the exceptions (the day resolver). */
export const ResolvedShift = z
  .object({
    date: Day,
    /** Instants (UTC). */
    start: Stamp,
    end: Stamp,
    /** Wall clock of the branch (`24:00` at the day's end). */
    startTime: WallTime,
    endTime: WallTime,
    mode: ShiftMode,
    stepMinutes: z.int().nullable(),
    capacity: z.int().nullable(),
    source: z.enum(['week', 'extra']).meta({ id: 'ResolvedShiftSource' }),
  })
  .meta({ id: 'ResolvedShift' });

export const ResolvedShiftList = z
  .object({ timeZone: z.string(), shifts: z.array(ResolvedShift) })
  .meta({ id: 'ResolvedShiftList' });
export type ResolvedShiftList = z.infer<typeof ResolvedShiftList>;

/** At most 31 dates (reason `range`). */
export const ResolvedShiftQuery = z
  .object({ branchId: z.uuid(), doctorId: z.uuid(), from: Day, to: Day })
  .meta({ id: 'ResolvedShiftQuery' });

// ---------------------------------------------------------------------------------------------
// Routes. Access as the hours (`schedules.manage` for every doctor and the closures,
// `schedules.manage_own` for one's own leave and extra shifts), on `appointments.manage`.

export const schedulingExceptionsList = defineContract({
  operationId: 'schedulingExceptionsList',
  method: 'GET',
  path: '/scheduling/exceptions',
  summary: 'A branch’s leave, extra shifts and closures by date',
  request: { query: ScheduleExceptionListQuery },
  responses: { 200: ScheduleExceptionList, 404: ErrorEnvelope },
});

export const schedulingExceptionsCreate = defineContract({
  operationId: 'schedulingExceptionsCreate',
  method: 'POST',
  path: '/scheduling/exceptions',
  summary: 'Add a leave, an extra shift or a closure',
  // 409 `exception_overlap`, `shift_overlap`.
  request: { body: CreateScheduleExceptionRequest },
  responses: { 201: ScheduleException, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingExceptionsUpdate = defineContract({
  operationId: 'schedulingExceptionsUpdate',
  method: 'PATCH',
  path: '/scheduling/exceptions/:id',
  summary: 'Edit a leave, an extra shift or a closure',
  // 409 `exception_overlap`, `shift_overlap`, `exception_past`, `stale`.
  request: { params: ScheduleExceptionParams, body: UpdateScheduleExceptionRequest },
  responses: { 200: ScheduleException, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingExceptionsRemove = defineContract({
  operationId: 'schedulingExceptionsRemove',
  method: 'DELETE',
  path: '/scheduling/exceptions/:id',
  summary: 'Remove a leave, an extra shift or a closure (kept in the history)',
  // 409 `exception_past`, `stale`.
  request: { params: ScheduleExceptionParams, query: RemoveScheduleExceptionQuery },
  responses: { 200: ScheduleException, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingShifts = defineContract({
  operationId: 'schedulingShifts',
  method: 'GET',
  path: '/scheduling/shifts',
  summary: 'A doctor’s shifts in a branch on some dates, after leave, extra shifts and closures',
  request: { query: ResolvedShiftQuery },
  responses: { 200: ResolvedShiftList, 400: ErrorEnvelope, 404: ErrorEnvelope },
});
