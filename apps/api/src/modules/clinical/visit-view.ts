// The `Visit` every visit route answers with (spec A-07 criteria 1, 4, 5, 29, 32; slice A-07-02),
// built from the rows in the caller's transaction for a member who may read it (visit-access.ts),
// and the one `clinical.visit_viewed` row of that answer (criterion 28): the chart is its target, so
// the chart's read log lists it; ids, role keys and a support grant's id only.
import { renderNote } from '@shifa/clinical-templates';
import type { Visit, VisitAppointment } from '@shifa/contracts';
import { auditEvent, membership, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { ReadAudit } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { entriesByAppointment, findAppointment } from '../appointments/index.ts';
import { appointmentBranch, todayIn, typeRefs } from '../scheduling/index.ts';
import { headOf } from './age.ts';
import { alertsOf, fileOf } from './alerts.ts';
import { diagnosesOf, diagnosisView } from './diagnoses-store.ts';
import type { DiagnosisLists } from './diagnosis-list.ts';
import { activeHistory } from './history-store.ts';
import { chartVisitRows, chartVisits, readableBranches } from './timeline.ts';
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
  { clock, lists }: { clock: Clock; lists: DiagnosisLists },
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
  const branches = await readableBranches(tx, who, chart.id);
  const last = await chartVisitRows(tx, chart.id, branches, { signedBefore: row, limit: 1 });
  const [lastVisit] = await chartVisits(tx, lists, last);
  return {
    id: row.id,
    patient: headOf(chart, today),
    doctor: {
      memberId: row.doctorMemberId,
      name: doctor.name,
      active: doctor.status === 'active',
    },
    branchId: row.branchId,
    timeZone: branch.timeZone,
    appointment,
    visitType: { id: type.id, name: type.name },
    reasonForVisit: reason,
    state: row.state,
    // Nothing written or recorded yet (later slices add their rows here; gap 14).
    empty: isUnwritten(sections) && vitals.length === 0 && diagnoses.length === 0,
    template,
    sections: renderNote({ template, answers: [...sections.values()] }).map((s) => ({
      linkId: s.linkId,
      text: s.text,
      version: sections.get(s.linkId)?.version ?? 0,
    })),
    vitals: await vitalsViews(tx, vitals),
    diagnoses: diagnoses.map((d) => diagnosisView(lists, d)),
    alerts: alertsOf(lists, history, today),
    summary: { ...fileOf(lists, history), lastVisit: lastVisit ?? null },
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    allowed: allowedOn(who, visit),
    supportSession: who.principal.support !== undefined,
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
