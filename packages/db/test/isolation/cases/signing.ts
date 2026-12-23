// Isolation cases of the A-07-07 tables: what a visit is signed with (`visit_service`,
// `visit_observation`, `visit_condition`), its addenda (all append-only) and the notice of an
// addendum (marked seen, never deleted). The same ids in both clinics: unique within a clinic only.
// Every value and text is invented.
import { and, eq, isNull } from 'drizzle-orm';
import {
  visit,
  visitAddendum,
  visitAddendumNotice,
  visitCondition,
  visitObservation,
  visitService,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf } from './parents.ts';
import { prepareVisit, VISIT } from './visit.ts';
import { prepareVitals, VITALS } from './vitals.ts';

const ACTOR = fixtureId('isolation signing author');
const ADDENDUM = fixtureId('isolation addendum');
const DIAGNOSIS = fixtureId('isolation signed diagnosis');
const AT = new Date('2026-12-23T08:00:00Z');

/** The isolation visit signed in each clinic. */
export async function prepareSignedVisit(ctx: PrepareContext): Promise<void> {
  await prepareVisit(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx
        .update(visit)
        .set({ state: 'signed', signedAt: AT, signedBy: ACTOR })
        .where(eq(visit.id, VISIT)),
    );
  }
}

const addendumRow = (tenantId: string) => ({
  tenantId,
  id: ADDENDUM,
  visitId: VISIT,
  reason: 'correction' as const,
  text: 'ملحق تجريبي',
  authorMemberId: parentsOf(tenantId).membership,
  writtenAt: AT,
});

async function prepareAddendum(ctx: PrepareContext): Promise<void> {
  await prepareSignedVisit(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(visitAddendum).values(addendumRow(tenantId)));
  }
}

export const visitServiceCase = defineIsolationCase({
  table: 'visit_service',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(visitService).values({
      tenantId,
      visitId: VISIT,
      position: 0,
      invoiceId: fixtureId('isolation signed invoice'),
      invoiceLineId: fixtureId('isolation signed line'),
      serviceId: fixtureId('isolation signed service'),
      name: 'خدمة تجريبية',
      quantity: 1,
      unitCurrency: 'SYP',
      unitPriceMinor: 100n,
    });
  },
  paths: {
    'the services a visit was signed with': (tx) =>
      tx
        .select()
        .from(visitService)
        .where(eq(visitService.visitId, VISIT))
        .orderBy(visitService.position),
  },
});

export const visitObservationCase = defineIsolationCase({
  table: 'visit_observation',
  prepare: prepareVitals,
  seed: async (tx, tenantId) => {
    await tx.insert(visitObservation).values({
      tenantId,
      visitId: VISIT,
      vitalSetId: VITALS,
      observed: 'pulse',
      code: '8867-4',
      unit: '/min',
      definitionVersion: '2026.1',
      value: '71',
      mark: 'normal',
      observedAt: AT,
    });
  },
  paths: {
    'the observations of a visit': (tx) =>
      tx.select().from(visitObservation).where(eq(visitObservation.visitId, VISIT)),
    'every reading of one vital': (tx) =>
      tx.select().from(visitObservation).where(eq(visitObservation.observed, 'pulse')),
  },
});

export const visitConditionCase = defineIsolationCase({
  table: 'visit_condition',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(visitCondition).values({
      tenantId,
      visitId: VISIT,
      diagnosisId: DIAGNOSIS,
      kind: 'list',
      code: 'J00',
      listVersion: '2026.1',
      certainty: 'confirmed',
      status: 'active',
      recordedAt: AT,
    });
  },
  paths: {
    'the conditions of a visit': (tx) =>
      tx.select().from(visitCondition).where(eq(visitCondition.visitId, VISIT)),
    'every visit signed with a code': (tx) =>
      tx.select().from(visitCondition).where(eq(visitCondition.code, 'J00')),
  },
});

export const visitAddendumCase = defineIsolationCase({
  table: 'visit_addendum',
  prepare: prepareSignedVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(visitAddendum).values(addendumRow(tenantId));
  },
  paths: {
    'the addenda of a visit': (tx) =>
      tx.select().from(visitAddendum).where(eq(visitAddendum.visitId, VISIT)),
    'an addendum by id': (tx) =>
      tx.select().from(visitAddendum).where(eq(visitAddendum.id, ADDENDUM)),
  },
});

export const visitAddendumNoticeCase = defineIsolationCase({
  table: 'visit_addendum_notice',
  prepare: prepareAddendum,
  updatable: { column: 'seen_at', value: '2026-12-23T08:00:00Z' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(visitAddendumNotice).values({
      tenantId,
      addendumId: ADDENDUM,
      visitId: VISIT,
      memberId: parentsOf(tenantId).membership,
      createdAt: AT,
    });
  },
  paths: {
    'the notices of a visit not seen yet': (tx) =>
      tx
        .select()
        .from(visitAddendumNotice)
        .where(and(eq(visitAddendumNotice.visitId, VISIT), isNull(visitAddendumNotice.seenAt))),
  },
});
