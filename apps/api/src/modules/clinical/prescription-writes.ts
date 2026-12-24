// How a prescription's draft is reached for a write (spec A-08 criteria 8–10; slice A-08-03): held by
// its visit's lock, by its own doctor, while it is still a draft. A refusal that carries what the
// server holds (409 `stale`, 409 `allergy_unacknowledged`) is an answer about the patient: it is
// audited as a read, so it is returned from the transaction and thrown after the commit.
import { NotFoundException } from '@nestjs/common';
import type { Prescription } from '@shifa/contracts';
import { type AuditEventName, auditEvent, type Tx } from '@shifa/db';
import type { TenantDb } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { prescriptionSignal } from '../realtime/index.ts';
import {
  drugsChangedSince,
  findPrescription,
  type PrescriptionRow,
  touchPrescription,
} from './prescription-store.ts';
import { writable } from './prescription-view.ts';
import { assertOwn, type ClinicalWho, type ReadableVisit, readable } from './visit-access.ts';
import { type ClinicalActor, lockVisit } from './visit-store.ts';
import { visitViewRow, writeView } from './visit-view.ts';

export type RxActor = ClinicalActor & { userId: string };
export interface HeldPrescription {
  readonly row: PrescriptionRow;
  readonly visit: ReadableVisit;
}

/** An answer refused with something of the patient's in it. */
export class Refusal {
  constructor(readonly error: ApiError) {}
}

/** 409 `stale` with the draft as the server holds it, so no typed line is lost. */
export function staleDraft(prescription: Prescription): Refusal {
  const error = new ApiError(409, 'stale');
  error.figures = { prescription };
  return new Refusal(error);
}

export function documentIssued(documentId: string): ApiError {
  const error = new ApiError(409, 'document_issued');
  error.figures = { documentId };
  return error;
}

/** Runs `work`; a refusal's read row is committed before it is thrown. */
export async function settled<T>(
  tenants: TenantDb,
  who: ClinicalWho,
  requestId: string,
  work: (tx: Tx) => Promise<{ answer: T | Refusal; visit: ReadableVisit }>,
): Promise<T> {
  const answer = await tenants.run(who.scope, async (tx) => {
    const done = await work(tx);
    if (done.answer instanceof Refusal) {
      await writeView(tx, who, visitViewRow(who, done.visit.row, requestId));
    }
    return done.answer;
  });
  if (answer instanceof Refusal) throw answer.error;
  return answer;
}

/**
 * The member's own prescription, its visit locked until the transaction ends: 404 when they may not
 * read it, 403 when another doctor's.
 */
export async function heldPrescription(
  tx: Tx,
  who: ClinicalWho,
  id: string,
): Promise<HeldPrescription> {
  const found = await findPrescription(tx, id);
  if (!found) throw new NotFoundException();
  const visit = await readable(tx, who, await lockVisit(tx, found.visitId));
  assertOwn(who, visit);
  // Again under the lock: another device may have saved, issued or deleted it.
  const row = await findPrescription(tx, id);
  if (!row) throw new NotFoundException();
  return { row, visit };
}

/** 409 once issued, or on a signed visit unless it replaces a document. */
export function assertDraft({ row, visit }: HeldPrescription): void {
  if (row.documentId !== null) throw documentIssued(row.documentId);
  if (!writable(row, visit)) throw new ApiError(409, 'visit_signed');
}

/**
 * Null, or the draft as another version when one of the clinic's own drugs in it was changed since:
 * the doctor reads its lines as they would be printed now before anything is written over them.
 */
export async function movedByDrugs(
  tx: Tx,
  actor: RxActor,
  { row }: HeldPrescription,
): Promise<PrescriptionRow | null> {
  if (!(await drugsChangedSince(tx, row))) return null;
  const next = await touchPrescription(tx, actor, row.id);
  await signalRx(tx, actor.tenantId, next);
  return next;
}

/** One audit row of a prescription or a document: ids, keys and versions only (criterion 35). */
export async function auditRx(
  tx: Tx,
  { tenantId, userId, requestId }: RxActor,
  event: AuditEventName,
  targetId: string,
  data: Record<string, string | number | boolean | null | readonly string[]>,
): Promise<void> {
  await tx
    .insert(auditEvent)
    .values({ tenantId, actorId: userId, targetId, event, requestId, data });
}

export const signalRx = (
  tx: Tx,
  tenantId: string,
  { id: prescriptionId, visitId, version }: Pick<PrescriptionRow, 'id' | 'visitId' | 'version'>,
): Promise<void> => prescriptionSignal(tx, tenantId, { visitId, prescriptionId, version });
