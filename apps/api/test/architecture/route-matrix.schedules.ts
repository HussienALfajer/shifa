// Fixtures and samples of the route matrix for the A-04-03 working-hours routes: a fresh doctor
// of the callers' clinic in one shared branch (reads share one doctor), with a schedule whose usual week waits for a later
// date (the scheduled change), written as the superuser so each call sees access only. The
// callers are not members, so a doctor caller reaches another doctor's week: 404.
import { randomUUID } from 'node:crypto';
import {
  branch,
  membership,
  roleAssignment,
  schedule,
  scheduleException,
  scheduleWeek,
} from '@shifa/db';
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

/** One branch per clinic for every matrix doctor (the matrix's setup hook has a time limit). */
const branches = new Map<string, Promise<string>>();

function branchOf(tenantId: string): Promise<string> {
  let id = branches.get(tenantId);
  if (!id) {
    id = superuserDb(workerDatabaseName())
      .insert(branch)
      .values({ tenantId, name: 'فرع الأوقات' })
      .returning({ id: branch.id })
      .then(([row]) => {
        if (!row) throw new Error('branch not written');
        return row.id;
      });
    branches.set(tenantId, id);
  }
  return id;
}

/** A new doctor of `tenantId` in the matrix branch, their schedule there with a scheduled change. */
export async function doctorScheduleOf(tenantId: string): Promise<DoctorSchedule> {
  const db = superuserDb(workerDatabaseName());
  const actor = fixtureId('matrix schedule owner');
  const at = new Date();
  const home = { id: await branchOf(tenantId) };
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

/** A fresh leave of a fresh doctor of `tenantId`, a year ahead. */
export async function doctorLeaveOf(tenantId: string): Promise<{ id: string; updatedAt: string }> {
  const { memberId } = await doctorScheduleOf(tenantId);
  const actor = fixtureId('matrix schedule owner');
  const [row] = await superuserDb(workerDatabaseName())
    .insert(scheduleException)
    .values({
      tenantId,
      kind: 'leave',
      memberId,
      dateFrom: '2099-02-01',
      dateTo: '2099-02-02',
      reasonKey: 'travel',
      createdBy: actor,
      updatedBy: actor,
    })
    .returning({ id: scheduleException.id, updatedAt: scheduleException.updatedAt });
  if (!row) throw new Error('leave not written');
  return { id: row.id, updatedAt: row.updatedAt.toISOString() };
}

const leaveFields = {
  from: '2099-03-01',
  to: '2099-03-01',
  startTime: null,
  endTime: null,
  mode: null,
  stepMinutes: null,
  capacity: null,
  reasonKey: 'sick',
  reasonText: null,
};

/** One doctor for every read (reads change nothing); writes take a fresh one each. */
let shared: Promise<DoctorSchedule> | undefined;
const readSchedule = (ctx: Parameters<Sample>[0]): Promise<DoctorSchedule> => {
  shared ??= ctx.doctorSchedule();
  return shared;
};

export const A04_SCHEDULE_SAMPLES: Readonly<Record<string, Sample>> = {
  'GET /scheduling/schedules': async (ctx) => ({
    url: `/scheduling/schedules?branchId=${(await readSchedule(ctx)).branchId}`,
  }),
  'GET /scheduling/schedules/:id': async (ctx) => {
    const s = await readSchedule(ctx);
    return { url: `/scheduling/schedules/${s.memberId}?branchId=${s.branchId}` };
  },
  'PUT /scheduling/schedules/:id': async (ctx) => {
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
  // A-04-05: the save's preview (the same body and reach)
  'POST /scheduling/schedules/:id/preview': async (ctx) => {
    const s = await ctx.doctorSchedule();
    return {
      url: `/scheduling/schedules/${s.memberId}/preview`,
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
  // A-04-05: the add's preview
  'POST /scheduling/exceptions/preview': async (ctx) => {
    const s = await ctx.doctorSchedule();
    return { body: { ...leaveFields, branchId: s.branchId, kind: 'leave', memberId: s.memberId } };
  },
  // A-04-08: the edit's preview
  'POST /scheduling/exceptions/:id/preview': async (ctx) => {
    const leave = await ctx.doctorLeave();
    return {
      url: `/scheduling/exceptions/${leave.id}/preview`,
      body: { ...leaveFields, expectedUpdatedAt: leave.updatedAt },
    };
  },
  'DELETE /scheduling/schedules/:id/pending': async (ctx) => {
    const s = await ctx.doctorSchedule();
    return {
      url: `/scheduling/schedules/${s.memberId}/pending?branchId=${s.branchId}&expectedUpdatedAt=${s.updatedAt}`,
    };
  },
  'GET /scheduling/doctors': async (ctx) => ({
    url: `/scheduling/doctors?branchId=${(await readSchedule(ctx)).branchId}`,
  }),
  // Part 2: exceptions and the resolved shifts (a doctor caller reaches another doctor's: 404)
  'GET /scheduling/exceptions': async (ctx) => ({
    url: `/scheduling/exceptions?branchId=${(await readSchedule(ctx)).branchId}`,
  }),
  'POST /scheduling/exceptions': async (ctx) => {
    const s = await ctx.doctorSchedule();
    return { body: { ...leaveFields, branchId: s.branchId, kind: 'leave', memberId: s.memberId } };
  },
  'PATCH /scheduling/exceptions/:id': async (ctx) => {
    const leave = await ctx.doctorLeave();
    return {
      url: `/scheduling/exceptions/${leave.id}`,
      body: { ...leaveFields, expectedUpdatedAt: leave.updatedAt },
    };
  },
  'DELETE /scheduling/exceptions/:id': async (ctx) => {
    const leave = await ctx.doctorLeave();
    return { url: `/scheduling/exceptions/${leave.id}?expectedUpdatedAt=${leave.updatedAt}` };
  },
  'GET /scheduling/shifts': async (ctx) => {
    const s = await readSchedule(ctx);
    return {
      url: `/scheduling/shifts?branchId=${s.branchId}&doctorId=${s.memberId}&from=2099-01-03&to=2099-01-09`,
    };
  },
};
