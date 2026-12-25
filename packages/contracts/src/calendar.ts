// «المواعيد» and the chart's appointments (spec A-04 criteria 1, 18, 19, 37, 38; slice A-04-05 part
// 3; screen contract rows of `A04Calendar` and `A04ChartCard`): one read per view. Times of shifts
// and blocked bands are wall-clock `HH:mm` of the branch's zone, whose IANA name every answer
// carries; appointments carry instants. A doctor reads only their own calendar (`scope: "own"`).
import { z } from 'zod';
import { AppointmentEndReason } from './appointment-lifecycle.ts';
import { AppointmentSource, AppointmentStatus, WaitingApproval } from './appointment-status.ts';
import { AppointmentCard, AppointmentPatient, OnlineHold } from './appointments.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { ShiftMode, WallTime } from './schedules.ts';
import { RoomKind } from './scheduling.ts';

/** From 2000 (a calendar date before it is a typo; review L4: no 500 on a far year). */
const DAY = /^(2\d{3})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const realDate = (day: string): boolean => {
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
};
/** A real date (2026-02-31 refused: 400, not 500; security review L4). */
const Day = z.string().regex(DAY).refine(realDate);
const Stamp = z.iso.datetime();
const Count = z.int().min(0);
/** `24:00`: a band to the day's end. */
const BandTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/);

export const CalendarScope = z.enum(['all', 'own']).meta({ id: 'CalendarScope' });
export const CalendarGroupBy = z.enum(['doctor', 'room']).meta({ id: 'CalendarGroupBy' });

export const CalendarDayQuery = z
  .object({
    branchId: z.uuid(),
    /** Default: today in the branch's zone. */
    date: Day.optional(),
    doctorId: z.uuid().optional(),
    groupBy: CalendarGroupBy.optional(),
    /** Each card's `patient.contactPhone` (the printed day); needs `appointments.manage`. */
    includePhone: z.stringbool().optional(),
  })
  .meta({ id: 'CalendarDayQuery' });

export const CalendarWeekQuery = z
  .object({ branchId: z.uuid(), doctorId: z.uuid(), from: Day })
  .meta({ id: 'CalendarWeekQuery' });

export const CalendarMonthQuery = z
  .object({
    branchId: z.uuid(),
    month: z.string().regex(/^2\d{3}-(0[1-9]|1[0-2])$/),
    doctorId: z.uuid().optional(),
  })
  .meta({ id: 'CalendarMonthQuery' });

/** A working band of the day (leave and closures already cut out). */
export const CalendarShift = z
  .object({
    start: WallTime,
    end: BandTime,
    mode: ShiftMode,
    stepMinutes: z.int().nullable(),
    capacity: z.int().nullable(),
    source: z.enum(['week', 'extra']).meta({ id: 'CalendarShiftSource' }),
  })
  .meta({ id: 'CalendarShift' });

/** A hatched band: the doctor's leave or the branch's closure (with its reason). */
export const CalendarBlocked = z
  .object({
    start: WallTime,
    end: BandTime,
    kind: z.enum(['leave', 'closure']).meta({ id: 'CalendarBlockedKind' }),
    reason: z.string().nullable(),
  })
  .meta({ id: 'CalendarBlocked' });

export const CalendarPatient = AppointmentPatient.extend({
  /** Only with `includePhone`. */
  contactPhone: z.string().optional(),
}).meta({ id: 'CalendarPatient' });

/** A-11a-05: as on the queue's entry: only `true`, for who answers requests in the branch. */
const similar = z.literal(true).optional();

export const CalendarCard = AppointmentCard.extend({ patient: CalendarPatient, similar }).meta({
  id: 'CalendarCard',
});
export type CalendarCard = z.infer<typeof CalendarCard>;

/**
 * A number of a queue shift, by number; cancelled numbers left out, never reused. A-05-14 (the
 * list's arrival column, screen contract row "The list view"): its `status`, `source` (`walk_in`
 * for a walk-in of the shift) and `arrivedAt` once the patient arrived.
 */
export const CalendarQueueNumber = z
  .object({
    number: z.int().min(1),
    appointmentId: z.uuid(),
    patientName: z.string(),
    overbooked: z.boolean(),
    expectedAt: Stamp,
    status: AppointmentStatus,
    source: AppointmentSource,
    arrivedAt: Stamp.nullable(),
    /** A-11a-04: waits for the clinic. */
    approval: WaitingApproval.nullable(),
    similar,
  })
  .meta({ id: 'CalendarQueueNumber' });

/** A queue shift: «12 من 30» and its numbers in order. */
export const CalendarQueue = z
  .object({
    start: WallTime,
    end: BandTime,
    capacity: Count,
    taken: Count,
    numbers: z.array(CalendarQueueNumber),
  })
  .meta({ id: 'CalendarQueue' });

const column = {
  shifts: z.array(CalendarShift),
  blocked: z.array(CalendarBlocked),
  /** Slot appointments, not cancelled, by start. */
  appointments: z.array(CalendarCard),
  queues: z.array(CalendarQueue),
};

export const CalendarDoctor = z
  .object({ memberId: z.uuid(), name: z.string(), specialty: z.string().nullable(), ...column })
  .meta({ id: 'CalendarDoctor' });

/** A room column's working band. */
export const CalendarSpan = z
  .object({ start: WallTime, end: BandTime })
  .meta({ id: 'CalendarSpan' });

/** A room's column (`groupBy=room`): its slot appointments; queue bookings take no room. */
export const CalendarRoom = z
  .object({
    id: z.uuid(),
    name: z.string(),
    kind: RoomKind,
    order: Count,
    /** The branch's opening span that day (its doctors' first start to last end); null: closed. */
    span: CalendarSpan.nullable(),
    appointments: z.array(CalendarCard),
  })
  .meta({ id: 'CalendarRoom' });

export const CalendarClosure = z
  .object({ reason: z.string().nullable() })
  .meta({ id: 'CalendarClosure' });

/**
 * The branch's day. `needsMovingCount`: «مواعيد تحتاج نقلاً» in this member's scope, null without
 * `appointments.manage` there (no bar). `hasAnySchedule`: some doctor of the branch has hours.
 */
export const CalendarDay = z
  .object({
    timeZone: z.string(),
    date: Day,
    today: z.boolean(),
    scope: CalendarScope,
    doctors: z.array(CalendarDoctor),
    rooms: z.array(CalendarRoom),
    closure: CalendarClosure.nullable(),
    needsMovingCount: Count.nullable(),
    hasAnySchedule: z.boolean(),
    /** Held online now with these doctors that day (A-11a-04). */
    holds: z.array(OnlineHold),
  })
  .meta({ id: 'CalendarDay' });
export type CalendarDay = z.infer<typeof CalendarDay>;

export const CalendarWeekDay = z
  .object({ date: Day, today: z.boolean(), ...column })
  .meta({ id: 'CalendarWeekDay' });

/** One doctor's week, Saturday first (OD-61). */
export const CalendarWeek = z
  .object({
    timeZone: z.string(),
    scope: CalendarScope,
    days: z.array(CalendarWeekDay),
    needsMovingCount: Count.nullable(),
  })
  .meta({ id: 'CalendarWeek' });
export type CalendarWeek = z.infer<typeof CalendarWeek>;

export const CalendarLeave = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'CalendarLeave' });

export const CalendarQueueFill = z
  .object({ taken: Count, capacity: Count })
  .meta({ id: 'CalendarQueueFill' });

export const CalendarMonthDay = z
  .object({
    date: Day,
    inMonth: z.boolean(),
    today: z.boolean(),
    /** Not cancelled. */
    appointmentCount: Count,
    closure: CalendarClosure.nullable(),
    leave: z.array(CalendarLeave),
    /** No shift for any listed doctor. */
    off: z.boolean(),
    queueFill: CalendarQueueFill.nullable(),
  })
  .meta({ id: 'CalendarMonthDay' });

/** The weeks of the month shown (5 or 6), Saturday first. */
export const CalendarMonth = z
  .object({ timeZone: z.string(), days: z.array(CalendarMonthDay) })
  .meta({ id: 'CalendarMonth' });
export type CalendarMonth = z.infer<typeof CalendarMonth>;

// ---------------------------------------------------------------------------------------------
// The chart's appointments (criteria 19, 38)

/**
 * A row of the chart card or history. `restricted`: a colleague's appointment for a doctor, by
 * date and doctor only (`appointment` null, not openable). `readOnly`: another branch's for a
 * branch-scoped member (`branchName` named). `cancelReason` and `past` for the history.
 */
export const PatientAppointmentRow = z
  .object({
    start: Stamp,
    doctorName: z.string(),
    restricted: z.boolean(),
    readOnly: z.boolean(),
    branchName: z.string().nullable(),
    cancelReason: AppointmentEndReason.nullable(),
    past: z.boolean(),
    appointment: AppointmentCard.nullable(),
  })
  .meta({ id: 'PatientAppointmentRow' });
export type PatientAppointmentRow = z.infer<typeof PatientAppointmentRow>;

export const PatientLastPast = z
  .object({ start: Stamp, doctorName: z.string() })
  .meta({ id: 'PatientLastPast' });

/** The patient's last type with each doctor: `{ memberId: typeId }` (improvement 11). */
export const LastTypeIdByDoctor = z.record(z.string(), z.uuid()).meta({ id: 'LastTypeIdByDoctor' });

export const PatientAppointmentsAllowed = z
  .object({ book: z.boolean() })
  .meta({ id: 'PatientAppointmentsAllowed' });

/**
 * «المواعيد» on the chart: up to 5 upcoming, nearest first; past ones not cancelled and the
 * cancelled ones counted apart; the patient's last type with each doctor (`{ memberId: typeId }`).
 * A-05-14: `noShowCount`, the chart's no-shows in this clinic (spec A-05 criterion 13).
 */
export const PatientAppointmentsCard = z
  .object({
    upcoming: z.array(PatientAppointmentRow),
    noShowCount: Count,
    pastCount: Count,
    cancelledCount: Count,
    lastPast: PatientLastPast.nullable(),
    lastTypeIdByDoctor: LastTypeIdByDoctor,
    allowed: PatientAppointmentsAllowed,
  })
  .meta({ id: 'PatientAppointmentsCard' });
export type PatientAppointmentsCard = z.infer<typeof PatientAppointmentsCard>;

export const PATIENT_APPOINTMENTS_RULES = { upcomingMax: 5, pageSize: 25 } as const;

export const PatientAppointmentsHistory = z
  .object({ items: z.array(PatientAppointmentRow), total: Count, page: z.int().min(1) })
  .meta({ id: 'PatientAppointmentsHistory' });
export type PatientAppointmentsHistory = z.infer<typeof PatientAppointmentsHistory>;

export const PatientAppointmentsParams = z
  .object({ id: z.uuid() })
  .meta({ id: 'PatientAppointmentsParams' });

export const PatientAppointmentsHistoryQuery = z
  .object({ page: z.coerce.number().int().min(1).max(1000).default(1) })
  .meta({ id: 'PatientAppointmentsHistoryQuery' });

// ---------------------------------------------------------------------------------------------
// Routes: `appointments.view`; a branch the member does not read answers 404.

export const schedulingCalendarDay = defineContract({
  operationId: 'schedulingCalendarDay',
  method: 'GET',
  path: '/scheduling/calendar/day',
  summary: 'The branch’s day by doctor or by room, everything the calendar draws',
  // 403 for `includePhone` without `appointments.manage`.
  request: { query: CalendarDayQuery },
  responses: { 200: CalendarDay, 404: ErrorEnvelope },
});

export const schedulingCalendarWeek = defineContract({
  operationId: 'schedulingCalendarWeek',
  method: 'GET',
  path: '/scheduling/calendar/week',
  summary: 'One doctor’s week in a branch',
  request: { query: CalendarWeekQuery },
  responses: { 200: CalendarWeek, 404: ErrorEnvelope },
});

export const schedulingCalendarMonth = defineContract({
  operationId: 'schedulingCalendarMonth',
  method: 'GET',
  path: '/scheduling/calendar/month',
  summary: 'The branch’s month: counts, leave, closures, days off and queue fill',
  request: { query: CalendarMonthQuery },
  responses: { 200: CalendarMonth, 404: ErrorEnvelope },
});

export const patientsAppointments = defineContract({
  operationId: 'patientsAppointments',
  method: 'GET',
  path: '/patients/:id/appointments',
  summary: 'The chart’s appointments card (writes no chart read)',
  request: { params: PatientAppointmentsParams },
  responses: { 200: PatientAppointmentsCard, 404: ErrorEnvelope },
});

export const patientsAppointmentsHistory = defineContract({
  operationId: 'patientsAppointmentsHistory',
  method: 'GET',
  path: '/patients/:id/appointments/history',
  summary: 'Every appointment of the chart, newest first, 25 a page',
  request: { params: PatientAppointmentsParams, query: PatientAppointmentsHistoryQuery },
  responses: { 200: PatientAppointmentsHistory, 404: ErrorEnvelope },
});
