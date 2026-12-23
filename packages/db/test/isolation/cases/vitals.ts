// Isolation cases of the A-07-03 tables: `vital_set`, `vital_range` and `clinical_setup` (updated in
// place, never deleted: the runner expects every DELETE refused by privileges) and
// `vital_set_revision` (append-only). The same ids in both clinics: unique within a clinic only.
// Values are invented.
import { desc, eq, inArray } from 'drizzle-orm';
import {
  clinicalSetup,
  visit,
  vitalRange,
  vitalSet,
  vitalSetRevision,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { chartId } from './patients.ts';
import { prepareVisit, VISIT } from './visit.ts';

const ACTOR = fixtureId('isolation vitals author');
export const VITALS = fixtureId('isolation vitals');
const AT = new Date('2026-12-23T08:00:00Z');

const setRow = (tenantId: string) => ({
  tenantId,
  id: VITALS,
  visitId: VISIT,
  takenAt: AT,
  pulse: '71',
  ageBand: 'adult' as const,
  marks: { pulse: 'normal' as const },
  rangeSource: 'platform' as const,
  rangeVersion: '2026.1',
  recordedBy: ACTOR,
  updatedBy: ACTOR,
});

export async function prepareVitals(ctx: PrepareContext): Promise<void> {
  await prepareVisit(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(vitalSet).values(setRow(tenantId)));
  }
}

export const vitalSetCase = defineIsolationCase({
  table: 'vital_set',
  prepare: prepareVisit,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(vitalSet).values(setRow(tenantId));
  },
  paths: {
    'a set by id': (tx) => tx.select().from(vitalSet).where(eq(vitalSet.id, VITALS)),
    'a visit’s sets, newest first': (tx) =>
      tx.select().from(vitalSet).where(eq(vitalSet.visitId, VISIT)).orderBy(desc(vitalSet.takenAt)),
    'the visits with vitals (the queue card)': (tx) =>
      tx
        .select()
        .from(vitalSet)
        .where(inArray(vitalSet.visitId, [VISIT])),
    'a chart’s sets over its visits': async (tx) => {
      const rows = await tx
        .select({ set: vitalSet })
        .from(vitalSet)
        .innerJoin(visit, eq(visit.id, vitalSet.visitId))
        .where(eq(visit.patientId, chartId(0)));
      return rows.map((r) => r.set);
    },
  },
});

export const vitalSetRevisionCase = defineIsolationCase({
  table: 'vital_set_revision',
  prepare: prepareVitals,
  seed: async (tx, tenantId) => {
    await tx.insert(vitalSetRevision).values({
      tenantId,
      vitalSetId: VITALS,
      version: 1,
      takenAt: AT,
      pulse: '17',
      ageBand: 'adult',
      marks: { pulse: 'low' },
      rangeSource: 'platform',
      rangeVersion: '2026.1',
      savedBy: ACTOR,
      replacedBy: ACTOR,
      replacedAt: AT,
    });
  },
  paths: {
    'the replaced values of a set': (tx) =>
      tx.select().from(vitalSetRevision).where(eq(vitalSetRevision.vitalSetId, VITALS)),
  },
});

export const vitalRangeCase = defineIsolationCase({
  table: 'vital_range',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(vitalRange).values({
      tenantId,
      vital: 'pulse',
      ageBand: 'adult',
      low: '55',
      high: '95',
      setBy: ACTOR,
      setAt: AT,
    });
  },
  paths: {
    'the clinic’s own ranges': (tx) => tx.select().from(vitalRange),
  },
});

export const clinicalSetupCase = defineIsolationCase({
  table: 'clinical_setup',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(clinicalSetup).values({ tenantId, rangesVersion: '2026.1' });
  },
  paths: {
    'the clinic’s clinical setup': (tx) => tx.select().from(clinicalSetup),
  },
});
