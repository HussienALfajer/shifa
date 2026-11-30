// Fixtures and samples of the route matrix for the A-04-03 working-hours routes: a fresh doctor
// of the callers' clinic in a fresh branch, with a schedule whose usual week waits for a later
// date (the scheduled change), written as the superuser so each call sees access only. The
// callers are not members, so a doctor caller reaches another doctor's week: 404.
import { randomUUID } from 'node:crypto';
import { branch, membership, roleAssignment, schedule, scheduleWeek } from '@shifa/db';
import { fixtureId, superuserDb, syntheticPhones, workerDatabaseName } from '@shifa/db/testing';
import type { Sample } from './route-matrix.expected.ts';

/** The doctors' phones (their own pool: the shared one is spent by the other samples). */
const phones = syntheticPhones(2026_12_03, 400);
let phoneIndex = 0;
function nextPhone(): string {
  const phone = phones[phoneIndex];
  phoneIndex += 1;
  if (!phone) throw new Error('out of schedule phones');
  return phone;
}

export interface DoctorSchedule {
  memberId: string;
  branchId: string;
  updatedAt: string;
}

/** A new doctor of `tenantId` in a new branch, their schedule there with a scheduled change. */
export async function doctorScheduleOf(tenantId: string): Promise<DoctorSchedule> {
  const db = superuserDb(workerDatabaseName());
  const actor = fixtureId('matrix schedule owner');
  const at = new Date();
  const [home] = await db
    .insert(branch)
    .values({ tenantId, name: 'فرع الأوقات' })
    .returning({ id: branch.id });
  if (!home) throw new Error('branch not written');
  const memberId = randomUUID();
  await db.insert(membership).values({
    id: memberId,
    tenantId,
    phoneE164: nextPhone(),
    displayName: 'طبيب المصفوفة',
    status: 'pending',
  });
  await db.insert(roleAssignment).values({ tenantId, membershipId: memberId, role: 'doctor' });
  const [row] = await db
    .insert(schedule)
    .values({
      tenantId,
      memberId,
      branchId: home.id,
      createdBy: actor,
      updatedBy: actor,
      createdAt: at,
      updatedAt: at,
    })
    .returning({ id: schedule.id, updatedAt: schedule.updatedAt });
  if (!row) throw new Error('schedule not written');
  await db
    .insert(scheduleWeek)
    .values({ tenantId, scheduleId: row.id, effectiveFrom: '2099-01-03', createdBy: actor });
  return { memberId, branchId: home.id, updatedAt: row.updatedAt.toISOString() };
}

export const A04_SCHEDULE_SAMPLES: Readonly<Record<string, Sample>> = {
  'GET /scheduling/schedules': async (ctx) => ({
    url: `/scheduling/schedules?branchId=${(await ctx.doctorSchedule()).branchId}`,
  }),
  'GET /scheduling/schedules/:memberId': async (ctx) => {
    const s = await ctx.doctorSchedule();
    return { url: `/scheduling/schedules/${s.memberId}?branchId=${s.branchId}` };
  },
  'PUT /scheduling/schedules/:memberId': async (ctx) => {
    const s = await ctx.doctorSchedule();
    return {
      url: `/scheduling/schedules/${s.memberId}`,
      body: {
        branchId: s.branchId,
        stepMinutes: 15,
        overbookLimit: 2,
        effectiveUntil: null,
        shifts: [{ weekday: 0, start: '09:00', end: '13:00', mode: 'slot', capacity: null }],
        expectedUpdatedAt: s.updatedAt,
      },
    };
  },
  'DELETE /scheduling/schedules/:memberId/pending': async (ctx) => {
    const s = await ctx.doctorSchedule();
    return {
      url: `/scheduling/schedules/${s.memberId}/pending?branchId=${s.branchId}&expectedUpdatedAt=${s.updatedAt}`,
    };
  },
  'GET /scheduling/doctors': async (ctx) => ({
    url: `/scheduling/doctors?branchId=${(await ctx.doctorSchedule()).branchId}`,
  }),
};
