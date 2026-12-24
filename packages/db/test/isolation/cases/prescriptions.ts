// Isolation cases of the A-08-03 tables: a visit's `prescription` and its lines (written again on each
// save), a doctor's templates, the issued documents (never deleted) and the counter of their
// numbers. The same ids and numbers in both clinics: unique within a clinic only. Content is
// invented.
import { and, desc, eq } from 'drizzle-orm';
import {
  clinicalDocument,
  documentCounter,
  prescription,
  prescriptionLine,
  prescriptionTemplate,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareMemberships } from './parents.ts';
import { chartId } from './patients.ts';
import { prepareVisit, VISIT } from './visit.ts';

const ACTOR = fixtureId('isolation prescription author');
export const PRESCRIPTION = fixtureId('isolation prescription');
export const PRESCRIPTION_LINE = fixtureId('isolation prescription line');
const TEMPLATE = fixtureId('isolation prescription template');
export const DOCUMENT = fixtureId('isolation clinical document');
const AT = new Date('2026-12-23T08:00:00Z');

export const prescriptionRow = (tenantId: string) => ({
  tenantId,
  id: PRESCRIPTION,
  visitId: VISIT,
  advice: 'راحة وسوائل دافئة',
  createdAt: AT,
  createdBy: ACTOR,
  updatedAt: AT,
  updatedBy: ACTOR,
});

export const lineRow = (tenantId: string) => ({
  tenantId,
  prescriptionId: PRESCRIPTION,
  id: PRESCRIPTION_LINE,
  position: 1,
  drugId: 'paracetamol-500-mg-tablet',
  amount: '1',
  unit: 'tablet' as const,
  frequency: 'perDay' as const,
  frequencyValue: 3,
  durationUnit: 'day' as const,
  durationCount: 5,
  quantity: 15,
  quantityComputed: true,
});

export const documentRow = (tenantId: string) => ({
  tenantId,
  id: DOCUMENT,
  patientId: chartId(0),
  visitId: VISIT,
  branchId: parentsOf(tenantId).branch,
  doctorMemberId: parentsOf(tenantId).membership,
  kind: 'prescription' as const,
  year: 2026,
  sequence: 1,
  issuedAt: AT,
  issuedBy: ACTOR,
  content: { lines: [] },
  signing: 'hand' as const,
});

export async function preparePrescription(ctx: PrepareContext): Promise<void> {
  await prepareVisit(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(prescription).values(prescriptionRow(tenantId)));
  }
}

export const prescriptionCase = defineIsolationCase({
  table: 'prescription',
  prepare: prepareVisit,
  updatable: { column: 'version', value: '2' },
  seed: async (tx, tenantId) => {
    await tx.insert(prescription).values(prescriptionRow(tenantId));
  },
  paths: {
    'a prescription by id': (tx) =>
      tx.select().from(prescription).where(eq(prescription.id, PRESCRIPTION)),
    'a visit’s prescriptions': (tx) =>
      tx.select().from(prescription).where(eq(prescription.visitId, VISIT)),
  },
});

export const prescriptionLineCase = defineIsolationCase({
  table: 'prescription_line',
  prepare: preparePrescription,
  updatable: { column: 'ack_reason', value: 'سبب آخر' },
  seed: async (tx, tenantId) => {
    await tx.insert(prescriptionLine).values({
      ...lineRow(tenantId),
      ackReason: 'سبب تجريبي',
      ackAt: AT,
      ackBy: ACTOR,
      ackItemIds: [fixtureId('isolation allergy')],
      ackItemRevisions: [0],
      ackState: 'match',
    });
  },
  paths: {
    'the lines in the doctor’s order': (tx) =>
      tx
        .select()
        .from(prescriptionLine)
        .where(eq(prescriptionLine.prescriptionId, PRESCRIPTION))
        .orderBy(prescriptionLine.position),
  },
});

export const prescriptionTemplateCase = defineIsolationCase({
  table: 'prescription_template',
  prepare: prepareMemberships,
  updatable: { column: 'version', value: '2' },
  seed: async (tx, tenantId) => {
    await tx.insert(prescriptionTemplate).values({
      tenantId,
      id: TEMPLATE,
      memberId: parentsOf(tenantId).membership,
      name: 'قالب تجريبي',
      matchKey: 'قالب تجريبي',
      lines: [{ drug: { source: 'platform', id: 'paracetamol-500-mg-tablet' } }],
      createdAt: AT,
      updatedAt: AT,
    });
  },
  paths: {
    'a doctor’s templates': (tx) =>
      tx.select().from(prescriptionTemplate).where(eq(prescriptionTemplate.id, TEMPLATE)),
  },
});

export const clinicalDocumentCase = defineIsolationCase({
  table: 'clinical_document',
  prepare: prepareVisit,
  updatable: { column: 'version', value: '2' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(clinicalDocument).values(documentRow(tenantId));
  },
  paths: {
    'a document by id': (tx) =>
      tx.select().from(clinicalDocument).where(eq(clinicalDocument.id, DOCUMENT)),
    'a chart’s last prescription': (tx) =>
      tx
        .select()
        .from(clinicalDocument)
        .where(
          and(
            eq(clinicalDocument.patientId, chartId(0)),
            eq(clinicalDocument.kind, 'prescription'),
            eq(clinicalDocument.state, 'issued'),
          ),
        )
        .orderBy(desc(clinicalDocument.issuedAt))
        .limit(1),
    'the document of a number': (tx) =>
      tx
        .select()
        .from(clinicalDocument)
        .where(
          and(
            eq(clinicalDocument.kind, 'prescription'),
            eq(clinicalDocument.year, 2026),
            eq(clinicalDocument.sequence, 1),
          ),
        ),
  },
});

export const documentCounterCase = defineIsolationCase({
  table: 'document_counter',
  updatable: { column: 'last', value: '2' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(documentCounter)
      .values({ tenantId, kind: 'prescription', year: 2026, last: 1 });
  },
  paths: { 'the last number': (tx) => tx.select().from(documentCounter) },
});
