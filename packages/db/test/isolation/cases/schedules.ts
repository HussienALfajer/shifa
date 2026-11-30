// Isolation cases of the A-04-03 working-hours tables. `schedule` holds a doctor's schedule per
// branch: shifa_app reads, adds and updates it in its own clinic and never deletes it (archived),
// so the runner expects every DELETE refused by privileges. `schedule_week` and `schedule_shift`
// are replaced by delete and add, never updated. The same doctor, branch and dates in both
// clinics: nothing is unique across clinics.
import { eq, isNull } from 'drizzle-orm';
import { schedule, scheduleException, scheduleShift, scheduleWeek } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const ACTOR = fixtureId('isolation schedules actor');
const scheduleId = (tenantId: string) => fixtureId(`isolation schedule ${tenantId}`);
const weekId = (tenantId: string) => fixtureId(`isolation schedule week ${tenantId}`);
const FROM = '2026-12-05';

const scheduleRow = (tenantId: string) => ({
  id: scheduleId(tenantId),
  tenantId,
  memberId: parentsOf(tenantId).membership,
  branchId: parentsOf(tenantId).branch,
  createdBy: ACTOR,
  updatedBy: ACTOR,
});

const weekRow = (tenantId: string) => ({
  id: weekId(tenantId),
  tenantId,
  scheduleId: scheduleId(tenantId),
  effectiveFrom: FROM,
  createdBy: ACTOR,
});

async function prepareParents(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
}

/** A schedule in each clinic before the week seeds. */
async function prepareSchedules(ctx: PrepareContext): Promise<void> {
  await prepareParents(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(schedule).values(scheduleRow(tenantId)));
  }
}

/** A schedule and its week in each clinic before the shift seeds. */
async function prepareWeeks(ctx: PrepareContext): Promise<void> {
  await prepareSchedules(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(scheduleWeek).values(weekRow(tenantId)));
  }
}

export const scheduleCase = defineIsolationCase({
  table: 'schedule',
  prepare: prepareParents,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(schedule).values(scheduleRow(tenantId));
  },
  paths: {
    'every schedule (doctor list, booking doctors, other branches, archive on leaving)': (tx) =>
      tx.select().from(schedule),
    'the active schedules': (tx) => tx.select().from(schedule).where(isNull(schedule.archivedAt)),
  },
});

export const scheduleWeekCase = defineIsolationCase({
  table: 'schedule_week',
  prepare: prepareSchedules,
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    await tx.insert(scheduleWeek).values(weekRow(tenantId));
  },
  paths: {
    'the weeks of schedules': (tx) => tx.select().from(scheduleWeek),
    'weeks from a date': (tx) =>
      tx.select().from(scheduleWeek).where(eq(scheduleWeek.effectiveFrom, FROM)),
  },
});

export const scheduleExceptionCase = defineIsolationCase({
  table: 'schedule_exception',
  prepare: prepareParents,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(scheduleException).values([
      {
        tenantId,
        kind: 'leave',
        memberId: parentsOf(tenantId).membership,
        dateFrom: FROM,
        dateTo: FROM,
        reasonKey: 'travel',
        createdBy: ACTOR,
        updatedBy: ACTOR,
      },
      {
        tenantId,
        kind: 'closure',
        branchId: parentsOf(tenantId).branch,
        dateFrom: FROM,
        dateTo: FROM,
        reasonKey: 'holiday',
        createdBy: ACTOR,
        updatedBy: ACTOR,
      },
    ]);
  },
  paths: {
    'every exception (lists, overlaps, the resolver)': (tx) => tx.select().from(scheduleException),
    'the exceptions not removed': (tx) =>
      tx.select().from(scheduleException).where(isNull(scheduleException.removedAt)),
  },
});

export const scheduleShiftCase = defineIsolationCase({
  table: 'schedule_shift',
  prepare: prepareWeeks,
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    await tx.insert(scheduleShift).values({
      tenantId,
      weekId: weekId(tenantId),
      weekday: 0,
      startMinute: 540,
      endMinute: 780,
      mode: 'slot',
    });
  },
  paths: {
    'the shifts of weeks': (tx) => tx.select().from(scheduleShift),
  },
});
