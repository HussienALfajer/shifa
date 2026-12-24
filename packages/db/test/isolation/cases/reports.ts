// Isolation cases of the A-08-05 tables: a doctor's reports while they are written, the plan bundles
// and what applying one added to a visit. The same ids and names in both clinics: unique within a
// clinic only. Content is invented.
import { and, eq } from 'drizzle-orm';
import { planBundle, planBundleApplication, reportDraft } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf, prepareMemberships } from './parents.ts';
import { chartId } from './patients.ts';
import { prepareVisit, VISIT } from './visit.ts';

const ACTOR = fixtureId('isolation report author');
export const REPORT = fixtureId('isolation report');
export const BUNDLE = fixtureId('isolation bundle');
export const APPLICATION = fixtureId('isolation bundle application');
const AT = new Date('2026-12-24T08:00:00Z');

export const reportRow = (tenantId: string) => ({
  tenantId,
  id: REPORT,
  memberId: parentsOf(tenantId).membership,
  patientId: chartId(0),
  visitId: VISIT,
  branchId: parentsOf(tenantId).branch,
  kind: 'sick_leave' as const,
  templateUrl: 'shifa:core/sick-leave',
  templateVersion: 1,
  answers: [{ linkId: 'leave_days', text: '3' }],
  createdAt: AT,
  createdBy: ACTOR,
  updatedAt: AT,
  updatedBy: ACTOR,
});

export const applicationRow = (tenantId: string) => ({
  tenantId,
  id: APPLICATION,
  visitId: VISIT,
  bundleId: BUNDLE,
  bundleName: 'باقة تجريبية',
  diagnosisIds: [fixtureId('isolation bundle diagnosis')],
  planAdded: 'راحة وسوائل',
  lines: [],
  followUp: '1w' as const,
  followUpOn: '2026-12-31',
  appliedAt: AT,
  appliedBy: ACTOR,
});

export const reportDraftCase = defineIsolationCase({
  table: 'report_draft',
  prepare: prepareVisit,
  updatable: { column: 'version', value: '2' },
  seed: async (tx, tenantId) => {
    await tx.insert(reportDraft).values(reportRow(tenantId));
  },
  paths: {
    'a report by id': (tx) => tx.select().from(reportDraft).where(eq(reportDraft.id, REPORT)),
    'a chart’s drafts': (tx) =>
      tx
        .select()
        .from(reportDraft)
        .where(and(eq(reportDraft.patientId, chartId(0)), eq(reportDraft.state, 'draft'))),
  },
});

export const planBundleCase = defineIsolationCase({
  table: 'plan_bundle',
  prepare: prepareMemberships,
  updatable: { column: 'version', value: '2' },
  seed: async (tx, tenantId) => {
    await tx.insert(planBundle).values({
      tenantId,
      id: BUNDLE,
      memberId: parentsOf(tenantId).membership,
      name: 'باقة تجريبية',
      matchKey: 'باقة تجريبية',
      shared: true,
      diagnoses: [],
      lines: [],
      advice: 'راحة وسوائل',
      createdAt: AT,
      updatedAt: AT,
    });
  },
  paths: {
    'the shared bundles': (tx) => tx.select().from(planBundle).where(eq(planBundle.shared, true)),
    'a bundle by id': (tx) => tx.select().from(planBundle).where(eq(planBundle.id, BUNDLE)),
  },
});

export const planBundleApplicationCase = defineIsolationCase({
  table: 'plan_bundle_application',
  prepare: prepareVisit,
  updatable: { column: 'undone_by', value: ACTOR },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(planBundleApplication)
      .values({ ...applicationRow(tenantId), undoneAt: AT, undoneBy: fixtureId('who undid') });
  },
  paths: {
    'what was applied to a visit': (tx) =>
      tx.select().from(planBundleApplication).where(eq(planBundleApplication.visitId, VISIT)),
  },
});
