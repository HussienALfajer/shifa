// Isolation cases of the A-11a-02 tables of the public page and the online rules. Every value is
// invented; the same number, day and rules in both clinics: nothing is unique across clinics.
import { and, eq } from 'drizzle-orm';
import {
  branchPlaceCheck,
  doctorListing,
  onlineRule,
  publicPage,
  publicVisitDaily,
  schedule,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const ACTOR = fixtureId('isolation public page actor');
const AT = new Date('2026-12-24T08:00:00Z');
const scheduleId = (tenantId: string) => fixtureId(`isolation online schedule ${tenantId}`);
const placeRow = (tenantId: string) => ({
  tenantId,
  branchId: parentsOf(tenantId).branch,
  branchName: 'فرع تجريبي',
  place: { address: 'شارع تجريبي', landmark: null, pin: null },
  changedAt: AT,
});

async function prepareSchedules(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(schedule).values({
        id: scheduleId(tenantId),
        tenantId,
        memberId: parentsOf(tenantId).membership,
        branchId: parentsOf(tenantId).branch,
        createdBy: ACTOR,
        updatedBy: ACTOR,
      }),
    );
  }
}

export const publicPageCase = defineIsolationCase({
  table: 'public_page',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(publicPage).values({ tenantId, updatedBy: ACTOR });
  },
  paths: { 'the clinic’s page': (tx) => tx.select().from(publicPage) },
});

export const doctorListingCase = defineIsolationCase({
  table: 'doctor_listing',
  prepare: prepareMemberships,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(doctorListing).values({
      tenantId,
      memberId: parentsOf(tenantId).membership,
      number: 1,
      agreed: true,
      agreedAt: AT,
    });
  },
  paths: {
    'the doctors’ rows': (tx) => tx.select().from(doctorListing),
    'the ones who agreed': (tx) =>
      tx.select().from(doctorListing).where(eq(doctorListing.agreed, true)),
  },
});

export const onlineRuleCase = defineIsolationCase({
  table: 'online_rule',
  prepare: prepareSchedules,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(onlineRule).values({
      tenantId,
      scheduleId: scheduleId(tenantId),
      enabled: true,
      typeIds: [fixtureId('isolation online type')],
      daysAhead: 30,
      noticeHours: 2,
      deadlineHours: 4,
      approval: false,
      updatedBy: ACTOR,
    });
  },
  paths: { 'the rules': (tx) => tx.select().from(onlineRule) },
});

export const publicVisitDailyCase = defineIsolationCase({
  table: 'public_visit_daily',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(publicVisitDaily).values({ tenantId, day: '2026-12-24', visits: 3 });
  },
  paths: { 'the days since publishing': (tx) => tx.select().from(publicVisitDaily) },
});

export const branchPlaceCheckCase = defineIsolationCase({
  table: 'branch_place_check',
  prepare: prepareBranches,
  updatable: { column: 'changed_by_name', value: 'موظف' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(branchPlaceCheck).values(placeRow(tenantId));
  },
  paths: {
    'the branches’ places': (tx) => tx.select().from(branchPlaceCheck),
    'one waiting': (tx) =>
      tx
        .select()
        .from(branchPlaceCheck)
        .where(and(eq(branchPlaceCheck.state, 'waiting'))),
  },
  refusedInserts: {
    'a place the clinic calls checked itself': async (tx, tenantId) => {
      await tx.insert(branchPlaceCheck).values({
        ...placeRow(tenantId),
        state: 'checked',
        decidedAt: AT,
        decidedBy: ACTOR,
      });
    },
  },
});
