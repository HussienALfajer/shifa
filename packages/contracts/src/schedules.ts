// Working hours (spec A-04 criteria 4, 5, 7, 26–29; slice A-04-03 part 1; screen contract rows of
// `A04Hours` and the booking's doctor list of `A04Book`): a doctor member's week per branch.
// Weekdays are 0 Saturday to 6 Friday (OD-61); times are wall-clock `HH:mm` of the branch's zone,
// an end up to `24:00`; dates are ISO dates in that zone. A week takes effect from a date (today
// by default); a later date is the one scheduled change (`pending`); a week with an end date is
// temporary (Ramadan) and the usual week returns after it. Saves send the stamp the screen read
// (`expectedUpdatedAt`, null before the first save; 409 `stale`). Shift rules answer 400
// `validation_failed` with a `reason`; an overlap with the doctor's shift in another branch on the
// same weekday answers 409 `shift_overlap` with `shiftOverlap`.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

/** «بالوقت» or «بأرقام الدور» (criterion 4). */
export const SHIFT_MODES = ['slot', 'queue'] as const;
export const ShiftMode = z.enum(SHIFT_MODES).meta({ id: 'ShiftMode' });
export type ShiftMode = z.infer<typeof ShiftMode>;

/** «لم تُضبط», «مضبوط», «مجدول» (a scheduled change waits; criteria 27, 28). */
export const ScheduleStatus = z.enum(['unset', 'set', 'scheduled']).meta({ id: 'ScheduleStatus' });
export type ScheduleStatus = z.infer<typeof ScheduleStatus>;

/** The limits of the week editor, shared with the database checks. */
export const SCHEDULE_RULES = {
  steps: [5, 10, 15, 20, 30],
  defaultStep: 15,
  capacityMin: 1,
  capacityMax: 300,
  overbookMax: 10,
  defaultOverbook: 2,
  /** Shifts one week holds at most (seven days of several shifts). */
  shiftsMax: 50,
  /** The day's end: a shift ends no later than 24:00 (spec edge case "Midnight"). */
  dayMinutes: 1440,
} as const;

/** `HH:mm` with hours 00–29: past `24:00` is the reason `after_midnight`, not a format error. */
const CLOCK = /^([01]\d|2\d):[0-5]\d$/;
export const WallTime = z
  .string()
  .regex(CLOCK)
  .meta({ id: 'WallTime', description: 'A wall-clock time `HH:mm` of the branch’s zone.' });

/** Minutes after midnight of a `HH:mm` (no check). */
export const minutesOf = (time: string): number =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** `HH:mm` of minutes after midnight (1440 → `24:00`). */
export const timeOf = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** A date that exists (no 30 February). */
function isRealDate(day: string): boolean {
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
}

/** `YYYY-MM-DD` that exists, a date of the branch's zone (as the other contracts' dates). */
const IsoDate = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
  .refine(isRealDate);
const Weekday = z.int().min(0).max(6);

/** A shift of the week; `capacity` for a queue shift only (null for a slot shift). */
export const WeeklyShift = z
  .object({
    weekday: Weekday,
    start: WallTime,
    end: WallTime,
    mode: ShiftMode,
    capacity: z.int().nullable(),
  })
  .meta({ id: 'WeeklyShift' });
export type WeeklyShift = z.infer<typeof WeeklyShift>;

/** A week and the dates it holds: `effectiveUntil` null for the usual week, a date for a temporary one. */
export const ScheduleWeek = z
  .object({
    effectiveFrom: IsoDate,
    effectiveUntil: IsoDate.nullable(),
    shifts: z.array(WeeklyShift),
  })
  .meta({ id: 'ScheduleWeek' });
export type ScheduleWeek = z.infer<typeof ScheduleWeek>;

export const OtherBranchShift = z
  .object({ weekday: Weekday, start: WallTime, end: WallTime })
  .meta({ id: 'OtherBranchShift' });

/** The doctor's current week in another branch, read only (improvement 22). */
export const OtherBranchWeek = z
  .object({ branchId: z.uuid(), branchName: z.string(), shifts: z.array(OtherBranchShift) })
  .meta({ id: 'OtherBranchWeek' });

/**
 * A doctor's schedule in one branch: the week in effect today (`current`), the scheduled change
 * (`pending`), the temporary week not yet ended (`temporary`), the step and the overbooking cap
 * (criterion 26), the doctor's other branches. `updatedAt` null: never saved.
 */
export const Schedule = z
  .object({
    memberId: z.uuid(),
    branchId: z.uuid(),
    timeZone: z.string(),
    stepMinutes: z.int(),
    overbookLimit: z.int(),
    current: ScheduleWeek.nullable(),
    pending: ScheduleWeek.nullable(),
    temporary: ScheduleWeek.nullable(),
    otherBranches: z.array(OtherBranchWeek),
    updatedAt: z.iso.datetime().nullable(),
    /** On a save's answer: the bookings it sent to «مواعيد تحتاج نقلاً» (A-04-05). */
    movedToNeedsMoving: z.int().min(0).optional(),
  })
  .meta({ id: 'Schedule' });
export type Schedule = z.infer<typeof Schedule>;

/** One row of the hours page's doctor list (improvement 26). */
export const ScheduleDoctor = z
  .object({
    memberId: z.uuid(),
    name: z.string(),
    status: ScheduleStatus,
    /** Weekdays with a shift in the current week. */
    days: z.int().min(0),
    weeklyMinutes: z.int().min(0),
    pendingFrom: IsoDate.nullable(),
  })
  .meta({ id: 'ScheduleDoctor' });

export const ScheduleDoctorList = z
  .object({ timeZone: z.string(), doctors: z.array(ScheduleDoctor) })
  .meta({ id: 'ScheduleDoctorList' });
export type ScheduleDoctorList = z.infer<typeof ScheduleDoctorList>;

/** A doctor the booking form offers (`hasSchedule` false: offered disabled, «لا أوقات عمل»). */
export const BookingDoctor = z
  .object({ memberId: z.uuid(), name: z.string(), hasSchedule: z.boolean() })
  .meta({ id: 'BookingDoctor' });

export const BookingDoctorList = z
  .object({ doctors: z.array(BookingDoctor) })
  .meta({ id: 'BookingDoctorList' });
export type BookingDoctorList = z.infer<typeof BookingDoctorList>;

export const BranchQuery = z.object({ branchId: z.uuid() }).meta({ id: 'BranchQuery' });

/** The doctor member's id (`id`: a support session's request audit names it, A-02 criterion 14). */
export const ScheduleParams = z.object({ id: z.uuid() }).meta({ id: 'ScheduleParams' });

type Ctx = z.core.$RefinementCtx<SetScheduleRequestShape>;

interface SetScheduleRequestShape {
  stepMinutes: number;
  shifts: WeeklyShift[];
}

/** Adds the rule's reason at `shifts.<i>.<field>` (400 `validation_failed`, criterion 28). */
function refuse(ctx: Ctx, index: number, field: string, reason: string): void {
  ctx.addIssue({ code: 'custom', path: ['shifts', index, field], params: { reason } });
}

/** The shift rules of criterion 28, each with its reason, in the order the editor checks them. */
function checkShifts(value: SetScheduleRequestShape, ctx: Ctx): void {
  value.shifts.forEach((shift, i) => {
    const start = minutesOf(shift.start);
    const end = minutesOf(shift.end);
    if (start >= SCHEDULE_RULES.dayMinutes) refuse(ctx, i, 'start', 'after_midnight');
    else if (end > SCHEDULE_RULES.dayMinutes) refuse(ctx, i, 'end', 'after_midnight');
    else if (end <= start) refuse(ctx, i, 'end', 'end_before_start');
    else if (shift.mode === 'slot' && end - start < value.stepMinutes) {
      refuse(ctx, i, 'end', 'shorter_than_step');
    }
    const capacity = shift.capacity;
    const inRange =
      capacity !== null &&
      capacity >= SCHEDULE_RULES.capacityMin &&
      capacity <= SCHEDULE_RULES.capacityMax;
    if (shift.mode === 'queue' ? !inRange : capacity !== null) {
      refuse(ctx, i, 'capacity', 'capacity_range');
    }
    // Overlap with an earlier shift of the same day (touching is fine).
    const clash = value.shifts.slice(0, i).some((other) => {
      if (other.weekday !== shift.weekday) return false;
      return minutesOf(other.start) < end && start < minutesOf(other.end);
    });
    if (clash) refuse(ctx, i, 'start', 'overlap_same_day');
  });
}

/**
 * Save a week (criteria 4, 5, 26, 27): the step and the cap apply at once; the shifts from
 * `effectiveFrom` (absent: today in the branch's zone; never earlier: reason `effective_date`) to
 * `effectiveUntil` (null: the usual week; else a temporary week, not before `effectiveFrom`). A
 * week on the date of another usual week replaces it; a later usual week replaces the scheduled
 * change; a temporary week replaces the one not yet ended.
 */
export const SetScheduleRequest = z
  .object({
    branchId: z.uuid(),
    stepMinutes: z.int().refine((v) => (SCHEDULE_RULES.steps as readonly number[]).includes(v)),
    overbookLimit: z.int().min(0).max(SCHEDULE_RULES.overbookMax),
    effectiveFrom: IsoDate.optional(),
    effectiveUntil: IsoDate.nullable(),
    shifts: z.array(WeeklyShift).max(SCHEDULE_RULES.shiftsMax),
    expectedUpdatedAt: z.iso.datetime().nullable(),
  })
  .superRefine(checkShifts)
  .meta({ id: 'SetScheduleRequest' });
export type SetScheduleRequest = z.infer<typeof SetScheduleRequest>;

/** Cancel the scheduled change: the branch and the stamp the screen read. */
export const CancelPendingQuery = z
  .object({ branchId: z.uuid(), expectedUpdatedAt: z.iso.datetime() })
  .meta({ id: 'CancelPendingQuery' });

// ---------------------------------------------------------------------------------------------
// Routes. Access: `schedules.manage` (every doctor of the branch) or `schedules.manage_own` (the
// member's own `memberId`; another one answers 404); a branch-scoped role acts in its branches
// only (403 `branch_not_held`). The route key is `appointments.manage`, which every role that
// holds either key holds (one key per route); the handler checks the two keys.

export const schedulingSchedulesList = defineContract({
  operationId: 'schedulingSchedulesList',
  method: 'GET',
  path: '/scheduling/schedules',
  summary: 'The doctors of a branch with the state of their week',
  request: { query: BranchQuery },
  responses: { 200: ScheduleDoctorList, 404: ErrorEnvelope },
});

export const schedulingScheduleGet = defineContract({
  operationId: 'schedulingScheduleGet',
  method: 'GET',
  path: '/scheduling/schedules/:id',
  summary: 'A doctor’s week in a branch: current, scheduled change and temporary week',
  // 404: not a doctor of this branch, or another doctor's for a member with own hours only.
  request: { params: ScheduleParams, query: BranchQuery },
  responses: { 200: Schedule, 404: ErrorEnvelope },
});

export const schedulingScheduleSet = defineContract({
  operationId: 'schedulingScheduleSet',
  method: 'PUT',
  path: '/scheduling/schedules/:id',
  summary: 'Save a doctor’s week in a branch from a date',
  // 400 with a shift reason or `effective_date`; 409 `shift_overlap`, `stale`.
  request: { params: ScheduleParams, body: SetScheduleRequest },
  responses: { 200: Schedule, 400: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingSchedulePendingCancel = defineContract({
  operationId: 'schedulingSchedulePendingCancel',
  method: 'DELETE',
  path: '/scheduling/schedules/:id/pending',
  summary: 'Cancel a doctor’s scheduled change in a branch',
  // 404: nothing scheduled; 409 `stale`.
  request: { params: ScheduleParams, query: CancelPendingQuery },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const schedulingDoctors = defineContract({
  operationId: 'schedulingDoctors',
  method: 'GET',
  path: '/scheduling/doctors',
  summary: 'The doctors the booking form offers in a branch',
  // A doctor without `schedules.manage` gets only themself.
  request: { query: BranchQuery },
  responses: { 200: BookingDoctorList, 404: ErrorEnvelope },
});
