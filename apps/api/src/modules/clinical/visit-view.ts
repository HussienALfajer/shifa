// The `Visit` every visit route answers with (spec A-07 criteria 1, 4, 5, 29, 32; slice A-07-02),
// built from the rows in the caller's transaction for a member who may read it (visit-access.ts),
// and the one `clinical.visit_viewed` row of that answer (criterion 28): the chart is its target, so
// the chart's read log lists it; ids, role keys and a support grant's id only.
import { renderNote } from '@shifa/clinical-templates';
import type { Visit, VisitAppointment } from '@shifa/contracts';
import { auditEvent, membership, type Tx } from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import type { ReadAudit } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { entriesByAppointment, findAppointment, namesByUser } from '../appointments/index.ts';
import { patientOverdue } from '../billing/index.ts';
import { appointmentBranch, todayIn, typeRefs } from '../scheduling/index.ts';
import { addendaOf } from './addenda-store.ts';
import { headOf } from './age.ts';
import { fileOf } from './alerts.ts';
import type { AttachmentViews } from './attachment-views.ts';
import { chartAttachments } from './attachments-store.ts';
import { appliedView, standingApplications } from './bundles-store.ts';
import { copiedMarks, hasCopyable, previousSigned } from './copied-sections.ts';
import { diagnosesOf, diagnosisView } from './diagnoses-store.ts';
import type { DiagnosisLists } from './diagnosis-list.ts';
import { plannedFollowUpOf } from './follow-up-plans.ts';
import { followUpOf } from './follow-ups.ts';
import { activeHistory } from './history-store.ts';
import { visitPrescriptions } from './prescription-view.ts';
import { hasReport } from './reports-store.ts';
import { servicesOf, servicesVersion } from './signing-store.ts';
import { mouthAccess } from './teeth-access.ts';
import { hasTeeth } from './teeth-store.ts';
import { chartVisits } from './timeline.ts';
import { alertsWith } from './told-by-patient.ts';
import { allowedOn, type ClinicalWho, type ReadableVisit, rolesIn } from './visit-access.ts';
import { isUnwritten, sectionsOf, type VisitRow } from './visit-store.ts';
import { setsOfVisit, vitalsViews } from './vitals-store.ts';

/** The appointment behind the visit and reception's reason for it. */
async function appointmentOf(
  tx: Tx,
  id: string | null,
): Promise<{ appointment: VisitAppointment | null; reason: string | null }> {
  const row = id === null ? undefined : await findAppointment(tx, id);
  if (!row) return { appointment: null, reason: null };
  const entry = (await entriesByAppointment(tx, [row.id])).get(row.id);
  return {
    appointment: {
      id: row.id,
      startsAt: row.startsAt.toISOString(),
      queueNumber: entry?.ticketNumber ?? row.queueNumber,
      inRoomSince: entry?.inRoomSince?.toISOString() ?? null,
      state: row.status,
    },
    reason: row.note,
  };
}

export async function visitView(
  tx: Tx,
  who: ClinicalWho,
  visit: ReadableVisit,
  {
    clock,
    lists,
    attachments: views,
  }: { clock: Clock; lists: DiagnosisLists; attachments: AttachmentViews },
): Promise<Visit> {
  const { row, chart } = visit;
  const sections = await sectionsOf(tx, row.id);
  const vitals = await setsOfVisit(tx, row.id);
  const diagnoses = await diagnosesOf(tx, row.id);
  const template = { url: row.templateUrl, version: row.templateVersion };
  const [doctor] = await tx
    .select({ name: membership.displayName, status: membership.status })
    .from(membership)
    .where(eq(membership.id, row.doctorMemberId));
  const branch = await appointmentBranch(tx, row.branchId);
  const type = (await typeRefs(tx, [row.typeId])).get(row.typeId);
  if (!doctor || !branch || !type) throw new Error('a visit without its doctor, branch or type');
  const today = todayIn(branch.timeZone, clock);
  const { appointment, reason } = await appointmentOf(tx, row.appointmentId);
  const history = await activeHistory(tx, chart.id);
  const last = await previousSigned(tx, who, visit);
  const [lastVisit] = await chartVisits(tx, lists, last ? [last] : []);
  const marks = await copiedMarks(
    tx,
    who,
    [...sections.values()].map((s) => s.copiedFromVisitId),
  );
  const services = await servicesOf(tx, who, row);
  const followUp = await followUpOf(tx, row, branch.timeZone);
  const plannedFollowUp = await plannedFollowUpOf(tx, row.id);
  const addenda = row.state === 'signed' ? await addendaOf(tx, row.id) : [];
  const attached = await chartAttachments(tx, chart.id, { visitId: row.id });
  const attachments = await views.of(tx, who, chart, attached);
  const prescriptions = await visitPrescriptions(tx, who, visit);
  const signer = await namesByUser(tx, [row.signedBy]);
  // Nothing written or recorded yet (gap 14). Reception's own lines on an appointment's invoice are
  // not the visit's; without an appointment the invoice is the visit's own (`visitsWithServices`).
  const empty =
    isUnwritten(sections) &&
    vitals.length === 0 &&
    diagnoses.length === 0 &&
    attachments.length === 0 &&
    prescriptions.length === 0 &&
    services.every((s) => s.addedByName === null && row.appointmentId !== null) &&
    followUp === null &&
    plannedFollowUp === null &&
    !(await hasReport(tx, row.id)) &&
    !(await hasTeeth(tx, row.id));
  return {
    id: row.id,
    patient: headOf(chart, today, await patientOverdue(tx, who, chart.id, clock)),
    doctor: {
      memberId: row.doctorMemberId,
      name: doctor.name,
      active: doctor.status === 'active',
    },
    own: visit.me !== null && visit.me === row.doctorMemberId,
    branchId: row.branchId,
    timeZone: branch.timeZone,
    appointment,
    visitType: { id: type.id, name: type.name },
    reasonForVisit: reason,
    state: row.state,
    empty,
    template,
    sections: renderNote({ template, answers: [...sections.values()] }).map((s) => ({
      linkId: s.linkId,
      text: s.text,
      version: sections.get(s.linkId)?.version ?? 0,
      copiedFrom: marks.get(sections.get(s.linkId)?.copiedFromVisitId ?? '') ?? null,
      addendaCount: addenda.filter((a) => a.linkId === s.linkId).length,
    })),
    dentalInNote: [...sections.values()].flatMap(({ linkId, dentalRecords }) =>
      (dentalRecords ?? []).map(({ recordId, version }) => ({ recordId, version, linkId })),
    ),
    vitals: await vitalsViews(tx, vitals),
    diagnoses: diagnoses.map((d) => diagnosisView(lists, d)),
    services,
    servicesVersion: servicesVersion(services),
    prescriptions,
    followUp,
    plannedFollowUp,
    bundles: (await standingApplications(tx, row.id)).map(appliedView),
    attachments,
    signed: row.signedAt && {
      at: row.signedAt.toISOString(),
      byName: signer.get(row.signedBy ?? '') ?? doctor.name,
    },
    addenda,
    alerts: await alertsWith(tx, lists, chart.id, history, today),
    summary: { ...fileOf(lists, history), lastVisit: lastVisit ?? null },
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    allowed: allowedOn(who, visit, { copyable: await hasCopyable(tx, last), empty }),
    supportSession: who.principal.support !== undefined,
    teeth: await mouthAccess(tx, who, chart.id, visit, clock.now()),
  };
}

/** The read row of an answer carrying `visit`, or some of its note. */
export function visitViewRow(
  who: ClinicalWho,
  visit: Pick<VisitRow, 'id' | 'patientId' | 'branchId'>,
  requestId: string,
): ReadAudit {
  const grantId = who.principal.support?.grantId;
  return {
    event: 'clinical.visit_viewed',
    targetId: visit.patientId,
    requestId,
    data: {
      visitId: visit.id,
      roles: [...new Set(rolesIn(who.principal, visit.branchId))].sort(),
      branchId: visit.branchId,
      ...(grantId === undefined ? {} : { grantId }),
    },
  };
}

/** Writes the read row in the read's own transaction (every scope but a support session's). */
/** Whether this member's reading of the visit was written in the last ten minutes. */
export async function viewedLately(
  tx: Tx,
  { scope }: ClinicalWho,
  visit: Pick<VisitRow, 'id' | 'patientId'>,
): Promise<boolean> {
  const { id, targetId, actorId, event, at, data } = auditEvent;
  const [row] = await tx
    .select({ id })
    .from(auditEvent)
    .where(
      and(
        eq(targetId, visit.patientId),
        eq(actorId, scope.userId),
        eq(event, 'clinical.visit_viewed'),
        sql`${at} > now() - interval '10 minutes'`,
        sql`${data}->>'visitId' = ${visit.id}`,
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function writeView(tx: Tx, who: ClinicalWho, row: ReadAudit): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: who.scope.tenantId,
    actorId: who.scope.userId,
    targetId: row.targetId,
    event: row.event,
    requestId: row.requestId,
    data: row.data,
  });
}
