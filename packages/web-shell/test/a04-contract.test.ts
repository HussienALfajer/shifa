// The A-04 screens' contract check (slice A-04-07 part 1; screen contract rows `A04Book`,
// `A04Detail`, `A04NeedsMoving`, `A04ChartCard`, `A04Calendar`): every fixture the page tests
// answer with parses with the contract's own schema, so the screens are tested on what the API
// sends. The checks the slice names on purpose: the detail's `contactPhone` may be null;
// `needsMovingCount` is null without `appointments.manage`; a chart-card row is one shape
// (`PatientAppointmentRow`) for an openable, a colleague's and another branch's appointment; a
// whole-day blocked band runs `00:00`–`24:00`; a room column carries its `span`.
import {
  AppointmentCard,
  AppointmentDetail,
  AppointmentTypeList,
  BookingDoctorList,
  CalendarDay,
  CalendarMonth,
  CalendarWeek,
  CreateAppointmentRequest,
  FreeTime,
  NeedsMoving,
  PatientAppointmentRow,
  PatientAppointmentsCard,
  PatientAppointmentsHistory,
  RescheduleAppointmentRequest,
  RoomList,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  BRANCH,
  DOCTORS,
  detail,
  freeTime,
  PATIENT,
  queueCard,
  queueTime,
  ROOMS,
  SLOT_DOCTOR,
  slotCard,
  TYPES,
} from './a04-support.ts';
import {
  calendarDay,
  calendarMonth,
  calendarWeek,
  chartRow,
  needsMoving,
  patientCard,
  patientHistory,
} from './a04-views.ts';

interface Schema {
  safeParse(value: unknown): { success: boolean; error?: { issues: unknown[] } | undefined };
}

function parses(schema: Schema, value: unknown) {
  const result = schema.safeParse(value);
  expect(result.success, JSON.stringify(result.error?.issues.slice(0, 3))).toBe(true);
}

describe('A04Book fixtures', () => {
  it('doctors, types, rooms and free time parse with their schemas', () => {
    parses(BookingDoctorList, DOCTORS);
    parses(AppointmentTypeList, TYPES);
    parses(RoomList, ROOMS);
    parses(FreeTime, freeTime());
    parses(FreeTime, queueTime());
    parses(FreeTime, queueTime(30, 30));
  });

  it('a booking and a reschedule body as the screen sends them', () => {
    parses(CreateAppointmentRequest, {
      id: crypto.randomUUID(),
      patientId: PATIENT.id,
      branchId: BRANCH,
      doctorId: SLOT_DOCTOR.memberId,
      typeId: TYPES.items[0]?.id,
      start: slotCard(1, '10:30').start,
      queue: null,
      roomId: null,
      note: null,
      source: 'phone',
      overbook: false,
    });
    parses(RescheduleAppointmentRequest, {
      doctorId: SLOT_DOCTOR.memberId,
      typeId: TYPES.items[1]?.id,
      start: null,
      queue: { date: '2026-12-03', shiftId: '17:00' },
      roomId: null,
      overbook: false,
      expectedUpdatedAt: slotCard(1, '10:30').updatedAt,
    });
  });

  it('a slot and a queue booking answer the card', () => {
    parses(AppointmentCard, slotCard(1, '10:15'));
    parses(AppointmentCard, queueCard(2));
  });
});

describe('A04Detail fixtures', () => {
  it('the detail parses, with or without the phone', () => {
    parses(AppointmentDetail, detail());
    parses(AppointmentDetail, detail(queueCard(2)));
    const reader = detail(slotCard(3, '11:00'), { clinicPhone: null });
    parses(AppointmentDetail, { ...reader, patient: { ...reader.patient, contactPhone: null } });
  });
});

describe('A04Calendar fixtures', () => {
  it('the day, week and month parse', () => {
    parses(CalendarDay, calendarDay());
    parses(CalendarWeek, calendarWeek());
    parses(CalendarMonth, calendarMonth());
  });

  it('a reader gets no needs-moving count; a closed day has no rooms span', () => {
    parses(CalendarDay, calendarDay({ needsMovingCount: null }));
    parses(CalendarWeek, calendarWeek({ needsMovingCount: null }));
    const closed = calendarDay({
      closure: { reason: 'عطلة رسمية' },
      rooms: calendarDay().rooms.map((r) => ({ ...r, span: null, appointments: [] })),
    });
    parses(CalendarDay, closed);
  });

  it('a whole-day blocked band runs 00:00–24:00', () => {
    const leave = calendarWeek().days[2]?.blocked[0];
    expect(leave).toMatchObject({ start: '00:00', end: '24:00' });
    expect(CalendarWeek.shape.days.element.shape.blocked.element.safeParse(leave).success).toBe(
      true,
    );
  });
});

describe('A04NeedsMoving fixtures', () => {
  it('the list parses, with and without a nearest time', () => {
    parses(NeedsMoving, needsMoving());
    parses(
      NeedsMoving,
      needsMoving({ items: [], counts: { total: 0, byCause: [], byDoctor: [] } }),
    );
  });
});

describe('A04ChartCard fixtures', () => {
  it('the card and the history parse; a row is one shape whatever it shows', () => {
    parses(PatientAppointmentsCard, patientCard());
    parses(PatientAppointmentsHistory, patientHistory());
    parses(PatientAppointmentRow, chartRow());
    parses(PatientAppointmentRow, chartRow({ restricted: true, appointment: null }));
    parses(PatientAppointmentRow, chartRow({ readOnly: true }));
  });
});
