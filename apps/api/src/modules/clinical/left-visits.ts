// What a visit says about a patient who is to be marked «لم يحضر» (spec A-05 criteria 2, 4; audit
// SCH-04), in the queue's transaction, after the occurrence's and the appointment's locks. A visit
// opens with the call (visit-open.ts), so one alone says only that they were called. A visit deleted
// here or by its doctor («احذف الفارغة») keeps its row, marked; no read finds it, and the next call
// opens another.
import { type Tx, visit } from '@shifa/db';
import { and, eq, gte, isNull, or } from 'drizzle-orm';
import type { AppointmentRow } from '../appointments/index.ts';
import { hasVisitServices } from '../billing/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { unsignedSignal } from './addenda-store.ts';
import { diagnosesOf } from './diagnoses-store.ts';
import { plannedFollowUpOf } from './follow-up-plans.ts';
import { hasFollowUp } from './follow-ups.ts';
import { prescriptionsOf } from './prescription-store.ts';
import { hasReport } from './reports-store.ts';
import { isEmptyVisit } from './unsigned.ts';
import {
  auditVisit,
  type ClinicalActor,
  isUnwritten,
  lockVisit,
  sectionsOf,
  standing,
  touchVisit,
  type VisitRow,
  visitOfAppointment,
} from './visit-store.ts';

/** `discarded_by` of a visit no member discarded; the audit row names nobody. */
const NOBODY = '00000000-0000-0000-0000-000000000000';

/** Marks an empty draft deleted; the caller holds its lock. */
export async function discardVisit(
  tx: Tx,
  actor: ClinicalActor,
  { id, patientId, appointmentId }: VisitRow,
): Promise<void> {
  const row = await touchVisit(tx, actor, id, {
    discardedAt: actor.at,
    discardedBy: actor.userId ?? NOBODY,
  });
  await auditVisit(tx, actor, 'clinical.visit_discarded', id, { patientId, appointmentId });
  await visitSignal(tx, actor.tenantId, id, row.version);
  await unsignedSignal(tx, actor.tenantId, row);
}

/** The visit holds something of its doctor's: vitals and files may be anybody's. */
export async function isWritten(tx: Tx, held: VisitRow): Promise<boolean> {
  return (
    held.state !== 'draft' ||
    !isUnwritten(await sectionsOf(tx, held.id)) ||
    (await diagnosesOf(tx, held.id)).length > 0 ||
    (await hasVisitServices(tx, held)) ||
    (await hasFollowUp(tx, held.id)) ||
    (await plannedFollowUpOf(tx, held.id)) !== null ||
    (await prescriptionsOf(tx, held.id)).length > 0
  );
}

/**
 * The patient left: their visit is deleted when it is empty, and stays when it holds vitals or a
 * file. False, and nothing done, once its doctor wrote in it: the patient was here.
 */
export async function leaveVisit(
  tx: Tx,
  actor: ClinicalActor,
  appointmentId: string,
): Promise<boolean> {
  const found = await visitOfAppointment(tx, appointmentId);
  const held = found && (await lockVisit(tx, found.id));
  if (!held) return true;
  if ((await isWritten(tx, held)) || (await hasReport(tx, held.id))) return false;
  if (await isEmptyVisit(tx, held.id)) await discardVisit(tx, actor, held);
  return true;
}

/**
 * Whether a visit holds anything of a patient who arrived at `since`: the appointment's, or one
 * opened from the chart in the branch, as a doctor does after midnight, when nobody can be called.
 */
export async function wasSeen(
  tx: Tx,
  { id, patientId, branchId }: Pick<AppointmentRow, 'id' | 'patientId' | 'branchId'>,
  since: Date | null,
): Promise<boolean> {
  const onChart =
    since === null
      ? undefined
      : and(
          isNull(visit.appointmentId),
          eq(visit.patientId, patientId),
          eq(visit.branchId, branchId),
          gte(visit.createdAt, since),
        );
  const visits = await tx
    .select({ id: visit.id })
    .from(visit)
    .where(and(standing, or(eq(visit.appointmentId, id), onChart)));
  for (const { id: visitId } of visits) if (!(await isEmptyVisit(tx, visitId))) return true;
  return false;
}
