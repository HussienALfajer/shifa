// «طلبات الحجز» and the charts that online bookings made (spec A-11a criteria 20, 22, 26, 37, 39 to 41;
// slice A-11a-04; the screen contract's rows of `A11Requests` and `A11Marks`).
// `booking.requests.decide`: the owner and a receptionist, in their branches. A support session reads
// without names and phones. The first answer counts: the next one is told whose it was.
import { z } from 'zod';
import { SimilarChart } from './appointment-lifecycle.ts';
import { DeclineReason, OnlineSource } from './appointment-status.ts';
import { AppointmentCard, AppointmentDoctor } from './appointments.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { Sex } from './patient-card.ts';
import { CalendarDate } from './patient-input.ts';
import { PatientChart, PatientIdParams } from './patients.ts';

const Stamp = z.iso.datetime();
const count = z.int().min(0);
const Cursor = z.string().min(1).max(200);

export const OnlineRequestKind = z.enum(['new', 'move']).meta({ id: 'OnlineRequestKind' });
export const OnlineRequestPerson = z
  .object({
    patientId: z.uuid(),
    /** Null in a support session. */
    name: z.string().nullable(),
    sex: Sex,
    ageYears: count,
  })
  .meta({ id: 'OnlineRequestPerson' });
export const OnlineRequestType = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'OnlineRequestType' });
export const OnlineRequest = z
  .object({
    appointmentId: z.uuid(),
    kind: OnlineRequestKind,
    /** Of a move: the time it has now. */
    from: Stamp.nullable(),
    person: OnlineRequestPerson,
    doctor: AppointmentDoctor,
    type: OnlineRequestType,
    /** The time asked for, or the number's expected time. */
    startsAt: Stamp,
    number: z.int().min(1).nullable(),
    source: OnlineSource,
    at: Stamp,
    /** Nobody answers until then: the system ends it. */
    decideBy: Stamp,
    /** Of the chart; null of a chart this booking made. */
    noShows: count.nullable(),
    similar: SimilarChart.nullable(),
    updatedAt: Stamp,
  })
  .meta({ id: 'OnlineRequest' });
export type OnlineRequest = z.infer<typeof OnlineRequest>;

export const OnlineRequestsQuery = z
  .object({ branchId: z.uuid(), cursor: Cursor.optional() })
  .meta({ id: 'OnlineRequestsQuery' });
/** The soonest end first. */
export const OnlineRequestList = z
  .object({ items: z.array(OnlineRequest), nextCursor: Cursor.nullable() })
  .meta({ id: 'OnlineRequestList' });
export type OnlineRequestList = z.infer<typeof OnlineRequestList>;

export const OnlineRequestsCountQuery = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'OnlineRequestsCountQuery' });
/** `show`: a doctor of the branch approves online bookings, or a request waits (criterion 41). */
export const OnlineRequestsCount = z
  .object({ count, show: z.boolean() })
  .meta({ id: 'OnlineRequestsCount' });
export type OnlineRequestsCount = z.infer<typeof OnlineRequestsCount>;

export const OnlineRequestParams = z
  .object({ appointmentId: z.uuid() })
  .meta({ id: 'OnlineRequestParams' });
export const AcceptOnlineRequest = z
  .strictObject({ commandId: z.uuid(), expectedUpdatedAt: Stamp })
  .meta({ id: 'AcceptOnlineRequest' });
export type AcceptOnlineRequest = z.infer<typeof AcceptOnlineRequest>;
export const DeclineOnlineRequest = z
  .strictObject({ commandId: z.uuid(), reason: DeclineReason, expectedUpdatedAt: Stamp })
  .meta({ id: 'DeclineOnlineRequest' });
export type DeclineOnlineRequest = z.infer<typeof DeclineOnlineRequest>;

export const ComparedChart = z
  .object({
    patientId: z.uuid(),
    fileNumber: z.int().min(1),
    /** Null in a support session, as the phone. */
    name: z.string().nullable(),
    sex: Sex,
    birthDate: CalendarDate,
    birthDateEstimated: z.boolean(),
    phone: z.string().nullable(),
    lastVisitAt: Stamp.nullable(),
    noShows: count,
  })
  .meta({ id: 'ComparedChart' });
export type ComparedChart = z.infer<typeof ComparedChart>;
/** `online`: the chart the booking made; `existing`: the one it looks like. */
export const SimilarCharts = z
  .object({ online: ComparedChart, existing: ComparedChart, version: z.int().min(1) })
  .meta({ id: 'SimilarCharts' });
export type SimilarCharts = z.infer<typeof SimilarCharts>;

export const OnlinePatientParams = z
  .object({ patientId: z.uuid() })
  .meta({ id: 'OnlinePatientParams' });
export const JoinOnlinePatient = z
  .strictObject({ commandId: z.uuid(), intoPatientId: z.uuid(), expectVersion: z.int().min(1) })
  .meta({ id: 'JoinOnlinePatient' });
export type JoinOnlinePatient = z.infer<typeof JoinOnlinePatient>;
export const KeepOnlinePatient = z
  .strictObject({ commandId: z.uuid(), expectVersion: z.int().min(1) })
  .meta({ id: 'KeepOnlinePatient' });
export type KeepOnlinePatient = z.infer<typeof KeepOnlinePatient>;
/** The appointments that moved to the existing chart; the new, empty one is archived. */
export const JoinedPatient = z
  .object({ patientId: z.uuid(), appointments: z.array(AppointmentCard) })
  .meta({ id: 'JoinedPatient' });
export type JoinedPatient = z.infer<typeof JoinedPatient>;

/** «لا يحجز عبر الإنترنت» (criterion 26): the patient is asked to call; appointments stay. */
export const SetOnlineBooking = z
  .strictObject({ commandId: z.uuid(), blocked: z.boolean(), expectedUpdatedAt: Stamp })
  .meta({ id: 'SetOnlineBooking' });
export type SetOnlineBooking = z.infer<typeof SetOnlineBooking>;

const refused = { 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope } as const;

export const onlineRequestsList = defineContract({
  operationId: 'onlineRequestsList',
  method: 'GET',
  path: '/booking/requests',
  summary: 'The online bookings and moves of a branch that wait for an answer',
  request: { query: OnlineRequestsQuery },
  // 403 `branch_not_held`.
  responses: { 200: OnlineRequestList, 403: ErrorEnvelope },
});

export const onlineRequestsCount = defineContract({
  operationId: 'onlineRequestsCount',
  method: 'GET',
  path: '/booking/requests/count',
  summary: 'How many wait, and whether the menu shows them',
  request: { query: OnlineRequestsCountQuery },
  responses: { 200: OnlineRequestsCount, 403: ErrorEnvelope },
});

export const onlineRequestAccept = defineContract({
  operationId: 'onlineRequestAccept',
  method: 'POST',
  path: '/booking/requests/:appointmentId/accept',
  summary: 'Accept a booking, or a move, whose old time is free at once',
  request: { params: OnlineRequestParams, body: AcceptOnlineRequest },
  // 409 `request_handled` with who and when, `request_expired`, `original_closed`, `stale`.
  responses: { 200: AppointmentCard, ...refused },
});

export const onlineRequestDecline = defineContract({
  operationId: 'onlineRequestDecline',
  method: 'POST',
  path: '/booking/requests/:appointmentId/decline',
  summary: 'Decline with a reason the patient reads; the time is free again',
  request: { params: OnlineRequestParams, body: DeclineOnlineRequest },
  // As the accept, without `original_closed`.
  responses: { 200: AppointmentCard, ...refused },
});

export const onlinePatientSimilar = defineContract({
  operationId: 'onlinePatientSimilar',
  method: 'GET',
  path: '/booking/online-patients/:patientId/similar',
  summary: 'The chart a booking made beside the one it looks like; logged as both opened',
  request: { params: OnlinePatientParams },
  // 404: joined or kept already, or it looks like none.
  responses: { 200: SimilarCharts, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const onlinePatientJoin = defineContract({
  operationId: 'onlinePatientJoin',
  method: 'POST',
  path: '/booking/online-patients/:patientId/join',
  summary: 'Put the online bookings on the existing chart and archive the new one',
  request: { params: OnlinePatientParams, body: JoinOnlinePatient },
  // 409 `has_visit` (merge the charts), `limit_reached` `same_day`, `stale`.
  responses: { 200: JoinedPatient, ...refused },
});

export const onlinePatientKeep = defineContract({
  operationId: 'onlinePatientKeep',
  method: 'POST',
  path: '/booking/online-patients/:patientId/keep',
  summary: 'They are two people: the new chart stays',
  request: { params: OnlinePatientParams, body: KeepOnlinePatient },
  // 409 `stale`.
  responses: { 204: null, ...refused },
});

export const patientsOnlineBooking = defineContract({
  operationId: 'patientsOnlineBooking',
  method: 'PUT',
  path: '/patients/:id/online-booking',
  summary: 'Stop or allow online booking for a chart',
  request: { params: PatientIdParams, body: SetOnlineBooking },
  // 409 `stale`.
  responses: { 200: PatientChart, ...refused },
});
