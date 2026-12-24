// A visit opens (spec A-07 criteria 1–3; slice A-07-02): by itself in the transaction of the queue
// move that puts its appointment in the room (queue/call-writes.ts), or by its doctor's request
// (visits.service.ts). One visit per appointment, whoever comes first (a unique index; the loser
// takes the winner's row); a patient who leaves the room and returns finds the same visit. Opening
// adds the doctor to the chart's treating doctors (PLT-44) and writes `clinical.visit_opened`.
import { visitNoteTemplate } from '@shifa/clinical-templates';
import { type Tx, visit } from '@shifa/db';
import type { AppointmentRow } from '../appointments/index.ts';
import { hasVisitServices } from '../billing/index.ts';
import { joinTreatingDoctor } from '../patients/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { diagnosesOf } from './diagnoses-store.ts';
import { plannedFollowUpOf } from './follow-up-plans.ts';
import { hasFollowUp } from './follow-ups.ts';
import { prescriptionsOf } from './prescription-store.ts';
import {
  auditVisit,
  type ClinicalActor,
  isUnwritten,
  lockVisit,
  sectionsOf,
  touchVisit,
  type VisitRow,
  visitOfAppointment,
} from './visit-store.ts';

export interface NewVisit {
  patientId: string;
  doctorMemberId: string;
  branchId: string;
  typeId: string;
  appointmentId: string | null;
}

/** Inserts the visit, or null when its appointment already has one. */
async function insertVisit(
  tx: Tx,
  actor: ClinicalActor,
  input: NewVisit,
): Promise<VisitRow | null> {
  const template = visitNoteTemplate();
  const [row] = await tx
    .insert(visit)
    .values({
      tenantId: actor.tenantId,
      ...input,
      templateUrl: template.url,
      templateVersion: template.version,
      createdBy: actor.userId,
      updatedBy: actor.userId,
      createdAt: actor.at,
      updatedAt: actor.at,
    })
    .onConflictDoNothing()
    .returning();
  return row ?? null;
}

/** The doctor joins the chart's treating doctors (criterion 3); a move by the system adds none. */
async function joinDoctor(tx: Tx, actor: ClinicalActor, row: VisitRow): Promise<void> {
  const { tenantId, userId } = actor;
  if (userId === null) return;
  const scope = { tenantId, branchId: row.branchId, userId };
  await joinTreatingDoctor(tx, scope, row.patientId, row.doctorMemberId, actor.requestId);
}

/** Opens a visit, or returns null when the appointment already has one. */
export async function openVisit(
  tx: Tx,
  actor: ClinicalActor,
  input: NewVisit,
): Promise<VisitRow | null> {
  const row = await insertVisit(tx, actor, input);
  if (!row) return null;
  await auditVisit(tx, actor, 'clinical.visit_opened', row.id, {
    patientId: row.patientId,
    appointmentId: row.appointmentId,
    branchId: row.branchId,
    doctorMemberId: row.doctorMemberId,
  });
  await joinDoctor(tx, actor, row);
  return row;
}

/**
 * The visit of an appointment that is going into the room (or is there): opened now, or the one it
 * has. An unwritten draft follows an appointment that moved to another doctor, branch or type since,
 * with any vitals and files; one with a word, a diagnosis, a prescription, a follow-up or a service its doctor added stays its author's.
 */
export async function openVisitForAppointment(
  tx: Tx,
  actor: ClinicalActor,
  appointment: Pick<AppointmentRow, 'id' | 'patientId' | 'memberId' | 'branchId' | 'typeId'>,
): Promise<VisitRow> {
  const opened = await openVisit(tx, actor, {
    patientId: appointment.patientId,
    doctorMemberId: appointment.memberId,
    branchId: appointment.branchId,
    typeId: appointment.typeId,
    appointmentId: appointment.id,
  });
  if (opened) return opened;
  const found = await visitOfAppointment(tx, appointment.id);
  if (!found) throw new Error('an appointment’s visit neither opened nor found');
  const follows = (row: VisitRow) =>
    row.doctorMemberId === appointment.memberId &&
    row.branchId === appointment.branchId &&
    row.typeId === appointment.typeId;
  if (follows(found)) return found;
  const held = await lockVisit(tx, found.id);
  if (!held) throw new Error('a visit gone while moving it');
  if (follows(held) || held.state !== 'draft') return held;
  if (!isUnwritten(await sectionsOf(tx, held.id))) return held;
  if ((await diagnosesOf(tx, held.id)).length > 0) return held;
  if (await hasVisitServices(tx, held)) return held;
  if (await hasFollowUp(tx, held.id)) return held;
  if (await plannedFollowUpOf(tx, held.id)) return held;
  if ((await prescriptionsOf(tx, held.id)).length > 0) return held;
  const moved = await touchVisit(tx, actor, held.id, {
    doctorMemberId: appointment.memberId,
    branchId: appointment.branchId,
    typeId: appointment.typeId,
  });
  await auditVisit(tx, actor, 'clinical.visit_opened', moved.id, {
    patientId: moved.patientId,
    appointmentId: moved.appointmentId,
    branchId: moved.branchId,
    doctorMemberId: moved.doctorMemberId,
    previousDoctorMemberId: held.doctorMemberId,
  });
  await joinDoctor(tx, actor, moved);
  await visitSignal(tx, actor.tenantId, moved.id, moved.version);
  return moved;
}
