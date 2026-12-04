// Slice A-05-14 (screen contract rows of `A05Arrival`: "The list view" and "No-show count in
// booking and the chart card"): A-04's day list and the chart's appointments card carry what the
// arrival column and the no-show badge draw. Each queue number of the day gains its `status`,
// `source` and `arrivedAt` (a slot appointment already has them on its card); the chart's card
// gains `noShowCount`, up on a no-show and down on its undo (criterion 13).
import { CalendarDay, PatientAppointmentsCard } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  arrived,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  get,
  type Member,
  moved,
  moveTo,
  noShowOf,
  queueBooking,
  slotAt,
} from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_14);
  doctor = await w.doctor();
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

async function dayList() {
  const res = await get(
    w.world.app,
    `/scheduling/calendar/day?branchId=${w.clinic.branchId}&date=${DAY}`,
    w.desk.cookie,
  );
  if (res.statusCode !== 200) throw new Error(`day: ${String(res.statusCode)} ${res.body}`);
  return CalendarDay.parse(res.json());
}

async function chartCard(patientId: string) {
  const res = await get(w.world.app, `/patients/${patientId}/appointments`, w.desk.cookie);
  if (res.statusCode !== 200) throw new Error(`card: ${String(res.statusCode)} ${res.body}`);
  return PatientAppointmentsCard.parse(res.json());
}

describe('the chart card’s no-show count', () => {
  it('counts the chart’s no-shows, and the undo takes one off', async () => {
    const appt = await slotAt(w, doctor.membershipId, '12:00');
    await moveTo(w, '11:00');
    expect((await chartCard(appt.patient.id)).noShowCount).toBe(0);
    moved(await noShowOf(w.world.app, w.desk.cookie, appt.id, command(w.clock)));
    expect((await chartCard(appt.patient.id)).noShowCount).toBe(1);
    await arrived(w, appt.id);
    expect((await chartCard(appt.patient.id)).noShowCount).toBe(0);
  });
});

describe('the day list’s arrival column', () => {
  it('gives each queue number its status, source and arrival time', async () => {
    const first = await queueBooking(w, doctor.membershipId);
    const second = await queueBooking(w, doctor.membershipId);
    await moveTo(w, '17:05');
    const a = await arrived(w, second.id);

    const day = await dayList();
    const column = day.doctors.find((d) => d.memberId === doctor.membershipId);
    const numbers = column?.queues[0]?.numbers ?? [];
    expect(numbers.find((n) => n.appointmentId === first.id)).toMatchObject({
      status: 'booked',
      source: 'phone',
      arrivedAt: null,
    });
    expect(numbers.find((n) => n.appointmentId === second.id)).toMatchObject({
      status: 'waiting',
      source: 'phone',
      arrivedAt: a.entry.arrivedAt,
    });
  });
});
