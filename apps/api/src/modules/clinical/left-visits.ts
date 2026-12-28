// What a visit says about a patient who is to be marked «لم يحضر» (spec A-05 criteria 2, 4; audit
// SCH-04), in the queue's transaction, after the occurrence's and the appointment's locks. A visit
// opens with the call (visit-open.ts), so one alone says only that they were called. An empty one is
// left as it is: a note may still wait on the doctor's device, a new call finds the visit again, and
// its doctor can delete it («احذف الفارغة»).
import { type Tx, visit } from '@shifa/db';
import { and, gte, inArray, isNull, or } from 'drizzle-orm';
import type { AppointmentRow } from '../appointments/index.ts';
import { hasVisitServices } from '../billing/index.ts';
import { diagnosesOf } from './diagnoses-store.ts';
import { plannedFollowUpOf } from './follow-up-plans.ts';
import { hasFollowUp } from './follow-ups.ts';
import { prescriptionsOf } from './prescription-store.ts';
import { hasReport } from './reports-store.ts';
import { hasTeeth } from './teeth-store.ts';
import { emptyVisits } from './unsigned.ts';
import {
  isUnwritten,
  lockVisit,
  sectionsOf,
  standing,
  type VisitRow,
  visitOfAppointment,
} from './visit-store.ts';

/** The visit holds something of its doctor's: vitals and files may be anybody's. */
export async function isWritten(tx: Tx, held: VisitRow): Promise<boolean> {
  return (
    held.state !== 'draft' ||
    !isUnwritten(await sectionsOf(tx, held.id)) ||
    (await diagnosesOf(tx, held.id)).length > 0 ||
    (await hasVisitServices(tx, held)) ||
    (await hasFollowUp(tx, held.id)) ||
    (await plannedFollowUpOf(tx, held.id)) !== null ||
    (await prescriptionsOf(tx, held.id)).length > 0 ||
    (await hasTeeth(tx, held.id))
  );
}

/** Whether its doctor wrote in the appointment's visit: the patient was here. Locks the visit. */
export async function visitWritten(tx: Tx, appointmentId: string): Promise<boolean> {
  const found = await visitOfAppointment(tx, appointmentId);
  const held = found && (await lockVisit(tx, found.id));
  if (!held) return false;
  return (await isWritten(tx, held)) || (await hasReport(tx, held.id));
}

export type Arrived = Pick<AppointmentRow, 'id' | 'patientId' | 'branchId'> & { arrivedAt: Date };

/**
 * Those of `arrived` with a visit that holds anything: the appointment's, or one opened from the
 * chart in the branch after they came, as a doctor does after midnight, when nobody can be called.
 */
export async function seenAmong(tx: Tx, arrived: readonly Arrived[]): Promise<Set<string>> {
  if (arrived.length === 0) return new Set();
  const first = new Date(Math.min(...arrived.map((a) => a.arrivedAt.getTime())));
  const ids = arrived.map((a) => a.id);
  const patients = arrived.map((a) => a.patientId);
  const onChart = and(
    isNull(visit.appointmentId),
    inArray(visit.patientId, patients),
    gte(visit.createdAt, first),
  );
  const visits = await tx
    .select({
      id: visit.id,
      appointmentId: visit.appointmentId,
      patientId: visit.patientId,
      branchId: visit.branchId,
      createdAt: visit.createdAt,
    })
    .from(visit)
    .where(and(standing, or(inArray(visit.appointmentId, ids), onChart)));
  const empty = await emptyVisits(
    tx,
    visits.map((v) => v.id),
  );
  const filled = visits.filter((v) => !empty.has(v.id));
  const isOf = (a: Arrived) => (v: (typeof visits)[number]) =>
    v.appointmentId === null
      ? v.patientId === a.patientId && v.branchId === a.branchId && v.createdAt >= a.arrivedAt
      : v.appointmentId === a.id;
  return new Set(arrived.filter((a) => filled.some(isOf(a))).map((a) => a.id));
}
