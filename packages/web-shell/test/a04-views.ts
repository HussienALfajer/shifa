// Fixtures of the A-04 views that read many appointments (slice A-04-07): the calendar's day,
// week and month, «مواعيد تحتاج نقلاً» and the chart's «المواعيد» card with its history. Built on
// a04-support.ts; checked against the contracts by a04-contract.test.ts.
import type { Schemas } from '@shifa/api-client-ts';
import {
  AID,
  BRANCH,
  CLINIC_PHONE,
  DATE,
  OTHER_PATIENT,
  PATIENT,
  PHONE,
  QUEUE_DOCTOR,
  queueCard,
  ROOM_1,
  ROOM_2,
  SLOT_DOCTOR,
  slotCard,
  ZONE,
} from './a04-support.ts';

type Day = Schemas['CalendarDay'];
type Doctor = Schemas['CalendarDoctor'];

const SLOT_SHIFT: Doctor['shifts'][number] = {
  start: '09:00',
  end: '13:00',
  mode: 'slot',
  stepMinutes: 15,
  capacity: null,
  source: 'week',
};

const QUEUE_SHIFT: Doctor['shifts'][number] = {
  start: '17:00',
  end: '21:00',
  mode: 'queue',
  stepMinutes: null,
  capacity: 30,
  source: 'week',
};

export const BOOKED = slotCard(1, '10:15');
export const CONFIRMED = slotCard(2, '11:00', {
  status: 'confirmed',
  patient: OTHER_PATIENT,
  type: { ...slotCard(0, '09:00').type },
});
export const OVER = slotCard(3, '10:15', { overbooked: true, room: ROOM_1 });

export function slotDoctor(extra: Partial<Doctor> = {}): Doctor {
  return {
    ...SLOT_DOCTOR,
    specialty: null,
    shifts: [SLOT_SHIFT],
    blocked: [],
    appointments: [BOOKED, OVER, CONFIRMED],
    queues: [],
    ...extra,
  };
}

export function queueDoctor(extra: Partial<Doctor> = {}): Doctor {
  const card = queueCard(9);
  return {
    ...QUEUE_DOCTOR,
    specialty: null,
    shifts: [QUEUE_SHIFT],
    blocked: [],
    appointments: [],
    queues: [
      {
        start: '17:00',
        end: '21:00',
        capacity: 30,
        taken: 12,
        numbers: [
          {
            number: 13,
            appointmentId: card.id,
            patientName: card.patient.displayName,
            overbooked: false,
            expectedAt: card.queue?.expectedAt ?? card.start,
            // A-05-14: the arrival column's facts.
            status: card.status,
            source: card.source,
            approval: null,
            arrivedAt: card.queue?.arrivedAt ?? null,
          },
        ],
      },
    ],
    ...extra,
  };
}

export function calendarDay(extra: Partial<Day> = {}): Day {
  return {
    holds: [],
    timeZone: ZONE,
    date: DATE,
    today: true,
    scope: 'all',
    doctors: [slotDoctor(), queueDoctor()],
    rooms: [
      {
        ...ROOM_1,
        kind: 'room',
        order: 0,
        span: { start: '09:00', end: '21:00' },
        appointments: [OVER],
      },
      {
        ...ROOM_2,
        kind: 'room',
        order: 1,
        span: { start: '09:00', end: '21:00' },
        appointments: [BOOKED, CONFIRMED],
      },
    ],
    closure: null,
    needsMovingCount: 4,
    hasAnySchedule: true,
    ...extra,
  };
}

export function calendarWeek(
  extra: Partial<Schemas['CalendarWeek']> = {},
): Schemas['CalendarWeek'] {
  const days = [
    '2026-11-28',
    '2026-11-29',
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    DATE,
    '2026-12-04',
  ];
  return {
    timeZone: ZONE,
    scope: 'all',
    days: days.map((date, i) => ({
      date,
      today: date === DATE,
      shifts: i === 6 ? [] : [SLOT_SHIFT],
      blocked:
        i === 2 ? [{ start: '00:00', end: '24:00', kind: 'leave' as const, reason: null }] : [],
      appointments: date === DATE ? [BOOKED, CONFIRMED] : [],
      queues: [],
    })),
    needsMovingCount: 4,
    ...extra,
  };
}

export function calendarMonth(): Schemas['CalendarMonth'] {
  const days: Schemas['CalendarMonth']['days'] = [];
  for (let i = 0; i < 35; i += 1) {
    const at = new Date(Date.UTC(2026, 10, 28 + i));
    const date = at.toISOString().slice(0, 10);
    days.push({
      date,
      inMonth: at.getUTCMonth() === 11,
      today: date === DATE,
      appointmentCount: date === DATE ? 14 : 0,
      closure: date === '2026-12-25' ? { reason: 'عيد الميلاد' } : null,
      leave: date === '2026-12-07' ? [{ ...SLOT_DOCTOR }] : [],
      off: at.getUTCDay() === 5,
      queueFill: date === DATE ? { taken: 12, capacity: 30 } : null,
    });
  }
  return { timeZone: ZONE, days };
}

type Item = Schemas['NeedsMovingItem'];

export function movingItem(n: number, extra: Partial<Item> = {}): Item {
  const card = slotCard(20 + n, '09:30');
  return {
    ...card,
    patient: { ...card.patient, contactPhone: PHONE },
    cause: 'doctor_leave',
    causeDetail: null,
    causeAt: '2026-11-30T09:00:00.000Z',
    past: false,
    nearest: { start: '2026-12-03T07:00:00.000Z', roomId: ROOM_2.id },
    ...extra,
  };
}

export function needsMoving(extra: Partial<Schemas['NeedsMoving']> = {}): Schemas['NeedsMoving'] {
  return {
    timeZone: ZONE,
    clinicPhone: CLINIC_PHONE,
    counts: {
      total: 3,
      byCause: [
        { cause: 'doctor_leave', count: 2 },
        { cause: 'room_archived', count: 1 },
      ],
      byDoctor: [{ ...SLOT_DOCTOR, count: 3 }],
    },
    items: [
      movingItem(1),
      movingItem(2, { nearest: null }),
      movingItem(3, { cause: 'room_archived', causeDetail: ROOM_1.name }),
    ],
    ...extra,
  };
}

type Row = Schemas['PatientAppointmentRow'];

export function chartRow(extra: Partial<Row> = {}): Row {
  return {
    start: BOOKED.start,
    doctorName: SLOT_DOCTOR.name,
    restricted: false,
    readOnly: false,
    branchName: 'فرع الشهباء',
    cancelReason: null,
    past: false,
    appointment: BOOKED,
    ...extra,
  };
}

export function patientCard(
  extra: Partial<Schemas['PatientAppointmentsCard']> = {},
): Schemas['PatientAppointmentsCard'] {
  return {
    upcoming: [
      chartRow(),
      chartRow({ restricted: true, appointment: null, doctorName: QUEUE_DOCTOR.name }),
      chartRow({
        readOnly: true,
        branchName: 'فرع العزيزية',
        appointment: { ...CONFIRMED, branchId: AID(3), patient: PATIENT },
      }),
    ],
    pastCount: 5,
    cancelledCount: 2,
    lastPast: { start: '2026-11-12T08:00:00.000Z', doctorName: SLOT_DOCTOR.name },
    lastTypeIdByDoctor: { [SLOT_DOCTOR.memberId]: BOOKED.type.id },
    allowed: { book: true },
    noShowCount: 0,
    ...extra,
  };
}

export function patientHistory(page = 1, total = 9): Schemas['PatientAppointmentsHistory'] {
  const count = Math.min(25, total - (page - 1) * 25);
  return {
    items: Array.from({ length: Math.max(0, count) }, (_, i) =>
      chartRow({
        past: true,
        cancelReason: i === 1 ? 'patient_request' : null,
        appointment: slotCard(60 + i, '09:00', {
          status: i === 1 ? 'cancelled' : 'booked',
          branchId: BRANCH,
        }),
      }),
    ),
    total,
    page,
  };
}
