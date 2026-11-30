// Fixtures and samples of the route matrix for the A-04-04 booking routes: a fresh, active doctor
// of the callers' clinic in one shared branch with a slot week on every weekday from 2099-01-03,
// written as the superuser so each call sees access only. Every booking takes a fresh doctor and
// a fresh chart, so no call meets another's slot. The callers are not that doctor, so a doctor
// caller reaches another doctor's calendar: 404 (OD-155).
import { randomUUID } from 'node:crypto';
import {
  branch,
  membership,
  roleAssignment,
  schedule,
  scheduleShift,
  scheduleWeek,
  user,
} from '@shifa/db';
import { fixtureId, superuserDb, syntheticPhones, workerDatabaseName } from '@shifa/db/testing';
import type { Sample } from './route-matrix.expected.ts';

const phones = syntheticPhones(2026_12_04, 300);
let phoneIndex = 0;
function nextPhone(): string {
  const phone = phones[phoneIndex];
  phoneIndex += 1;
  if (!phone) throw new Error('out of booking phones');
  return phone;
}

export interface BookingDoctor {
  memberId: string;
  branchId: string;
}

const branches = new Map<string, Promise<string>>();

function branchOf(tenantId: string): Promise<string> {
  let id = branches.get(tenantId);
  if (!id) {
    id = superuserDb(workerDatabaseName())
      .insert(branch)
      .values({ tenantId, name: 'فرع الحجز' })
      .returning({ id: branch.id })
      .then(([row]) => {
        if (!row) throw new Error('branch not written');
        return row.id;
      });
    branches.set(tenantId, id);
  }
  return id;
}

/** A new active doctor of `tenantId` with 09:00–13:00 slots every day from 2099-01-03. */
export async function bookingDoctorOf(tenantId: string): Promise<BookingDoctor> {
  const db = superuserDb(workerDatabaseName());
  const actor = fixtureId('matrix booking owner');
  const branchId = await branchOf(tenantId);
  const userId = randomUUID();
  const phone = nextPhone();
  await db.insert(user).values({
    id: userId,
    name: 'طبيب الحجز',
    email: `${userId}@example.invalid`,
    phoneNumber: phone,
  });
  const memberId = randomUUID();
  await db.insert(membership).values({
    id: memberId,
    tenantId,
    userId,
    phoneE164: phone,
    displayName: 'طبيب الحجز',
    status: 'active',
  });
  await db.insert(roleAssignment).values({ tenantId, membershipId: memberId, role: 'doctor' });
  const [row] = await db
    .insert(schedule)
    .values({ tenantId, memberId, branchId, createdBy: actor, updatedBy: actor })
    .returning({ id: schedule.id });
  if (!row) throw new Error('schedule not written');
  const [week] = await db
    .insert(scheduleWeek)
    .values({ tenantId, scheduleId: row.id, effectiveFrom: '2099-01-03', createdBy: actor })
    .returning({ id: scheduleWeek.id });
  if (!week) throw new Error('week not written');
  await db.insert(scheduleShift).values(
    [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      tenantId,
      weekId: week.id,
      weekday,
      startMinute: 540,
      endMinute: 780,
      mode: 'slot' as const,
    })),
  );
  return { memberId, branchId };
}

let shared: Promise<BookingDoctor> | undefined;
const readDoctor = (ctx: Parameters<Sample>[0]): Promise<BookingDoctor> => {
  shared ??= ctx.bookingDoctor();
  return shared;
};

export const A04_BOOKING_SAMPLES: Readonly<Record<string, Sample>> = {
  'GET /scheduling/free-time': async (ctx) => {
    const d = await readDoctor(ctx);
    const type = await ctx.appointmentType();
    return {
      url: `/scheduling/free-time?branchId=${d.branchId}&doctorId=${d.memberId}&typeId=${type.id}&from=2099-01-05&to=2099-01-06`,
    };
  },
  'POST /appointments': async (ctx) => {
    const d = await ctx.bookingDoctor();
    const type = await ctx.appointmentType();
    const chart = await ctx.chart();
    return {
      body: {
        id: randomUUID(),
        patientId: chart.id,
        branchId: d.branchId,
        doctorId: d.memberId,
        typeId: type.id,
        start: '2099-01-05T07:00:00.000Z',
        queue: null,
        roomId: null,
        note: null,
        source: 'phone',
        overbook: false,
      },
    };
  },
};
