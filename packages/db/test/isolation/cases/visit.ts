// Isolation cases of the A-07-02 clinical tables: `visit` and `visit_section` (updated in place,
// never deleted: the runner expects every DELETE refused by privileges), `visit_section_revision`
// and `clinical_command` (append-only). The same ids in both clinics: unique within a clinic only.
// Note texts are invented.
import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  clinicalCommand,
  visit,
  visitFollowUp,
  visitSection,
  visitSectionRevision,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { ISOLATION_APPOINTMENT, isolationTypeId, prepareAppointments } from './appointments.ts';
import { parentsOf } from './parents.ts';
import { chartId } from './patients.ts';

const ACTOR = fixtureId('isolation visit author');
export const VISIT = fixtureId('isolation visit');
const COMMAND = fixtureId('isolation clinical command');
const AT = new Date('2026-12-23T08:00:00Z');

const visitRow = (tenantId: string) => ({
  tenantId,
  id: VISIT,
  patientId: chartId(0),
  doctorMemberId: parentsOf(tenantId).membership,
  branchId: parentsOf(tenantId).branch,
  appointmentId: ISOLATION_APPOINTMENT,
  typeId: isolationTypeId(tenantId),
  templateUrl: 'shifa:core/visit-note',
  templateVersion: 1,
  createdBy: ACTOR,
  updatedBy: ACTOR,
});

/** A draft visit of the isolation appointment in each clinic (later clinical cases reuse it). */
export async function prepareVisit(ctx: PrepareContext): Promise<void> {
  await prepareAppointments(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(visit).values(visitRow(tenantId)));
  }
}

export const visitCase = defineIsolationCase({
  table: 'visit',
  prepare: prepareAppointments,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(visit).values(visitRow(tenantId));
  },
  paths: {
    'a visit by id': (tx) => tx.select().from(visit).where(eq(visit.id, VISIT)),
    'the visit of an appointment': (tx) =>
      tx.select().from(visit).where(eq(visit.appointmentId, ISOLATION_APPOINTMENT)),
    'the visits of a day’s appointments (the queue card)': (tx) =>
      tx
        .select()
        .from(visit)
        .where(inArray(visit.appointmentId, [ISOLATION_APPOINTMENT])),
    'a chart’s visits, newest first': (tx) =>
      tx
        .select()
        .from(visit)
        .where(eq(visit.patientId, chartId(0)))
        .orderBy(desc(visit.createdAt)),
  },
});

export const visitSectionCase = defineIsolationCase({
  table: 'visit_section',
  prepare: prepareVisit,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(visitSection).values({
      tenantId,
      visitId: VISIT,
      linkId: 'plan',
      text: 'خطة تجريبية',
      version: 1,
      savedAt: AT,
      savedBy: ACTOR,
    });
  },
  paths: {
    'a visit’s sections': (tx) =>
      tx.select().from(visitSection).where(eq(visitSection.visitId, VISIT)),
  },
});

export const visitSectionRevisionCase = defineIsolationCase({
  table: 'visit_section_revision',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(visitSectionRevision).values({
      tenantId,
      visitId: VISIT,
      linkId: 'plan',
      version: 1,
      text: 'خطة تجريبية سابقة',
      savedAt: AT,
      savedBy: ACTOR,
      replacedAt: AT,
      replacedBy: ACTOR,
    });
  },
  paths: {
    'the replaced texts of a section': (tx) =>
      tx
        .select()
        .from(visitSectionRevision)
        .where(
          and(eq(visitSectionRevision.visitId, VISIT), eq(visitSectionRevision.linkId, 'plan')),
        ),
  },
});

export const visitFollowUpCase = defineIsolationCase({
  table: 'visit_follow_up',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(visitFollowUp).values({
      tenantId,
      visitId: VISIT,
      appointmentId: ISOLATION_APPOINTMENT,
      bookedBy: ACTOR,
      bookedAt: AT,
    });
  },
  paths: {
    'the follow-ups of a visit': (tx) =>
      tx.select().from(visitFollowUp).where(eq(visitFollowUp.visitId, VISIT)),
  },
});

export const clinicalCommandCase = defineIsolationCase({
  table: 'clinical_command',
  seed: async (tx, tenantId) => {
    await tx.insert(clinicalCommand).values({
      tenantId,
      id: COMMAND,
      kind: 'note_save',
      targetId: VISIT,
      result: { sections: { plan: 1 } },
      userId: ACTOR,
      deviceTime: AT,
    });
  },
  paths: {
    'a command by id': (tx) =>
      tx.select().from(clinicalCommand).where(eq(clinicalCommand.id, COMMAND)),
  },
});
