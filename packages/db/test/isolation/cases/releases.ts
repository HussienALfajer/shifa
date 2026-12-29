// Isolation cases of the A-11b-03 tables: what the patient may see (`patient_release`, never deleted,
// and its append-only versions) and the owner's settings of the patient app. The same ids in both
// clinics: unique within a clinic only. Every value is invented.
import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  clinicalDocument,
  patientAppSetup,
  patientRelease,
  patientReleaseVersion,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { chartId } from './patients.ts';
import { DOCUMENT, documentRow } from './prescriptions.ts';
import { prepareVisit, VISIT } from './visit.ts';

const ACTOR = fixtureId('isolation release actor');
export const RELEASE = fixtureId('isolation release');
const AT = new Date('2026-12-24T08:00:00Z');

export const releaseRow = (tenantId: string) => ({
  tenantId,
  id: RELEASE,
  subject: 'document' as const,
  documentId: DOCUMENT,
  state: 'shown' as const,
  how: 'by_itself' as const,
  at: AT,
  by: ACTOR,
});

/** The mouth of a chart (B-01-06). */
export const MOUTH_RELEASE = fixtureId('isolation mouth release');
export const mouthRow = (tenantId: string) => ({
  tenantId,
  id: MOUTH_RELEASE,
  subject: 'teeth' as const,
  patientId: chartId(0),
  state: 'shown' as const,
  how: 'by_doctor' as const,
  at: AT,
  by: ACTOR,
});

export async function prepareDocument(ctx: PrepareContext): Promise<void> {
  await prepareVisit(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(clinicalDocument).values(documentRow(tenantId)));
  }
}

export async function prepareRelease(ctx: PrepareContext): Promise<void> {
  await prepareDocument(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(patientRelease).values(releaseRow(tenantId)));
  }
}

export const patientReleaseCase = defineIsolationCase({
  table: 'patient_release',
  prepare: prepareDocument,
  updatable: { column: 'version', value: '2' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(patientRelease).values([releaseRow(tenantId), mouthRow(tenantId)]);
  },
  paths: {
    'a chart’s mouth': (tx) =>
      tx
        .select()
        .from(patientRelease)
        .where(eq(patientRelease.patientId, chartId(0))),
    'the releases of documents': (tx) =>
      tx
        .select()
        .from(patientRelease)
        .where(inArray(patientRelease.documentId, [DOCUMENT])),
    'a visit’s releases': (tx) =>
      tx
        .select({ tenantId: patientRelease.tenantId, state: patientRelease.state })
        .from(patientRelease)
        .innerJoin(clinicalDocument, eq(clinicalDocument.id, patientRelease.documentId))
        .where(eq(clinicalDocument.visitId, VISIT)),
  },
});

export const patientReleaseVersionCase = defineIsolationCase({
  table: 'patient_release_version',
  prepare: prepareRelease,
  seed: async (tx, tenantId) => {
    await tx.insert(patientReleaseVersion).values({
      tenantId,
      releaseId: RELEASE,
      version: 1,
      state: 'shown',
      how: 'by_itself',
      at: AT,
      by: ACTOR,
      found: 'نص تجريبي',
      todo: '',
      followUp: '',
    });
  },
  paths: {
    'a release’s last version': (tx) =>
      tx
        .select()
        .from(patientReleaseVersion)
        .where(and(eq(patientReleaseVersion.releaseId, RELEASE)))
        .orderBy(desc(patientReleaseVersion.version))
        .limit(1),
  },
});

export const patientAppSetupCase = defineIsolationCase({
  table: 'patient_app_setup',
  updatable: { column: 'near_default', value: '5' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(patientAppSetup).values({
      tenantId,
      prescription: true,
      sickLeave: true,
      medicalReport: true,
      referral: true,
      nearDefault: 3,
      selfCheckIn: false,
      updatedBy: ACTOR,
    });
  },
  paths: { 'the owner’s settings': (tx) => tx.select().from(patientAppSetup) },
});
