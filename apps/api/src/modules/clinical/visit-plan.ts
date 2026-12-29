// What a plan bundle writes to a visit and takes out again (spec A-08 criteria 18, 46; slice A-08-05),
// part by part, under the visit's lock the caller holds. Each part is written as the doctor would
// have written it, through the same stores and with the same audit rows, so there is no second way
// into a visit. A part that cannot be written throws, and nothing of the bundle stays.
import { randomUUID } from 'node:crypto';
import { answerProblem } from '@shifa/clinical-templates';
import { DIAGNOSIS_RULES, PRESCRIPTION_RULES } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import type { ClinicalHashKey } from '../identity/index.ts';
import { sameLine } from './bundle-parts.ts';
import {
  type ApplicationRow,
  begunByBundle,
  type KeptDiagnosis,
  type KeptLine,
} from './bundles-store.ts';
import { diagnosesOf, insertDiagnosis, removeDiagnosis } from './diagnoses-store.ts';
import { type DiagnosisLists, namedOf, sameDiagnosis } from './diagnosis-list.ts';
import { addedTo, says, without } from './plan-words.ts';
import {
  deletePrescription,
  findPrescription,
  insertPrescription,
  linesOf,
  type PrescriptionRow,
  prescriptionsOf,
  touchPrescription,
  writeLines,
} from './prescription-store.ts';
import { auditRx, type RxActor, signalRx } from './prescription-writes.ts';
import { type LineRow, saidOf } from './rx-lines.ts';
import { auditVisit, sectionsOf, type VisitRow, writeSection } from './visit-store.ts';

export const PLAN = 'plan';

const refuse = (reason: 'section_too_long' | 'too_many_lines') =>
  new RequestValidationError([{ path: 'body.parts', code: 'custom', reason }]);
const changedSince = () => new ApiError(409, 'changed_since');

/** The draft lines join: the visit's last one. */
export const draftOf = async (tx: Tx, visitId: string): Promise<PrescriptionRow | undefined> =>
  (await prescriptionsOf(tx, visitId, 'draft')).at(-1);

/** The plan with `advice` after it, or null when the note would not take it. */
export function planWith(row: VisitRow, text: string, advice: string): string | null {
  const template = { url: row.templateUrl, version: row.templateVersion };
  const next = text + addedTo(text, advice);
  return answerProblem(template, PLAN, next) === null ? next : null;
}

// ---- Adding ----

/** The diagnoses the visit does not have, added; answers their ids. */
export async function addDiagnoses(
  tx: Tx,
  actor: RxActor,
  lists: DiagnosisLists,
  { id: visitId, patientId }: VisitRow,
  diagnoses: readonly KeptDiagnosis[],
): Promise<string[]> {
  const held = (await diagnosesOf(tx, visitId)).map((d) => namedOf(lists, d));
  const added: string[] = [];
  for (const diagnosis of diagnoses) {
    const named = namedOf(lists, diagnosis);
    if (held.some((d) => sameDiagnosis(d, named))) continue;
    if (held.length >= DIAGNOSIS_RULES.visitMax) throw new ApiError(409, 'diagnosis_limit');
    const row = await insertDiagnosis(tx, actor, visitId, diagnosis);
    held.push(named);
    added.push(row.id);
    await auditVisit(tx, actor, 'clinical.diagnosis_added', visitId, {
      patientId,
      diagnosisId: row.id,
      version: row.version,
    });
  }
  return added;
}

/** `advice` on a line after the plan's words; answers what was put there, null when it was there. */
export async function addAdvice(
  tx: Tx,
  actor: RxActor,
  visit: VisitRow,
  advice: string,
): Promise<string | null> {
  const current = (await sectionsOf(tx, visit.id)).get(PLAN);
  const text = current?.text ?? '';
  if (says(text, advice)) return null;
  const next = planWith(visit, text, advice);
  if (next === null) throw refuse('section_too_long');
  await writePlan(tx, actor, visit, next);
  return addedTo(text, advice);
}

async function writePlan(tx: Tx, actor: RxActor, visit: VisitRow, text: string): Promise<void> {
  const current = (await sectionsOf(tx, visit.id)).get(PLAN);
  const version = await writeSection(
    tx,
    actor,
    visit.id,
    // A bundle's own words come and go beside those of the teeth.
    { linkId: PLAN, text, copiedFrom: null, dentalRecords: current?.dentalRecords ?? null },
    current,
  );
  await auditVisit(tx, actor, 'clinical.note_saved', visit.id, {
    patientId: visit.patientId,
    sections: [`${PLAN}:${String(version)}`],
  });
}

export type AddedLines = Pick<ApplicationRow, 'prescriptionId' | 'prescriptionBegun' | 'lines'>;

/** What a line says, so that a changed one is known; without its reason for an allergy. */
const markOf = (hashes: ClinicalHashKey, row: LineRow) => ({
  id: row.id,
  hash: hashes.of(saidOf(row)),
});

/**
 * The lines whose drug its draft prescription does not have, after those it has; a new draft without
 * one. Two of the bundle's own of one drug, as a dose taken down in steps, both go in.
 */
export async function addLines(
  tx: Tx,
  actor: RxActor,
  hashes: ClinicalHashKey,
  { id: visitId }: VisitRow,
  lines: readonly KeptLine[],
): Promise<AddedLines> {
  const draft = await draftOf(tx, visitId);
  const rows = draft ? await linesOf(tx, [draft.id]) : [];
  const held = rows.map((row) => ({ ...saidOf(row), id: row.id }));
  const added = lines
    .filter((line) => !held.some((l) => sameLine(l, line)))
    .map((line) => ({ ...line, id: randomUUID() }));
  if (added.length === 0) return { prescriptionId: null, prescriptionBegun: false, lines: [] };
  const all = [...held, ...added];
  if (all.length > PRESCRIPTION_RULES.linesMax) throw refuse('too_many_lines');
  const { tenantId } = actor;
  const joined = draft ?? (await insertPrescription(tx, actor, { visitId }));
  if (!draft) await auditRx(tx, actor, 'clinical.prescription_added', joined.id, { visitId });
  await writeLines(tx, tenantId, joined.id, all);
  await savedLines(tx, actor, joined.id, all.length);
  const ids = new Set<string>(added.map((l) => l.id));
  const kept = (await linesOf(tx, [joined.id])).filter((l) => ids.has(l.id));
  return {
    prescriptionId: joined.id,
    prescriptionBegun: draft === undefined,
    lines: kept.map((row) => markOf(hashes, row)),
  };
}

/** The draft's next version, its audit row and its signal. */
async function savedLines(tx: Tx, actor: RxActor, id: string, count: number): Promise<void> {
  const row = await touchPrescription(tx, actor, id);
  const { visitId, version } = row;
  await auditRx(tx, actor, 'clinical.prescription_saved', id, { visitId, version, count });
  await signalRx(tx, actor.tenantId, row);
}

// ---- Taking out ----

/** 409 `changed_since` when a diagnosis it added was changed or removed. */
export async function takeDiagnoses(
  tx: Tx,
  actor: RxActor,
  { id: visitId, patientId }: VisitRow,
  ids: readonly string[],
): Promise<void> {
  const held = new Map((await diagnosesOf(tx, visitId)).map((d) => [d.id, d]));
  for (const id of ids) {
    const row = held.get(id);
    if (row?.version !== 1) throw changedSince();
    await removeDiagnosis(tx, actor, row);
    const data = { patientId, diagnosisId: id, version: row.version };
    await auditVisit(tx, actor, 'clinical.diagnosis_removed', visitId, data);
  }
}

/** 409 `changed_since` when the words it added are not there as they were. */
export async function takeAdvice(
  tx: Tx,
  actor: RxActor,
  visit: VisitRow,
  added: string,
): Promise<void> {
  const text = (await sectionsOf(tx, visit.id)).get(PLAN)?.text ?? '';
  const next = without(text, added);
  if (next === null) throw changedSince();
  await writePlan(tx, actor, visit, next);
}

/**
 * 409 `changed_since` when a line it added was changed, removed, given a reason for an allergy or
 * issued. A draft a bundle began goes with its last line, while no advice was written on it.
 */
export async function takeLines(
  tx: Tx,
  actor: RxActor,
  hashes: ClinicalHashKey,
  prescriptionId: string,
  added: readonly { id: string; hash: string }[],
): Promise<void> {
  const draft = await findPrescription(tx, prescriptionId);
  if (draft?.state !== 'draft') throw changedSince();
  const rows = await linesOf(tx, [prescriptionId]);
  const held = new Map(rows.map((r) => [r.id, r]));
  for (const { id, hash } of added) {
    const row = held.get(id);
    if (row?.ackReason !== null || markOf(hashes, row).hash !== hash) throw changedSince();
    held.delete(id);
  }
  const left = [...held.values()].map((row) => ({ ...saidOf(row), id: row.id }));
  if (left.length === 0 && draft.advice === null && (await begunByBundle(tx, prescriptionId))) {
    await deletePrescription(tx, prescriptionId);
    const { visitId, version } = draft;
    const data = { visitId, version };
    await auditRx(tx, actor, 'clinical.prescription_discarded', prescriptionId, data);
    await signalRx(tx, actor.tenantId, { id: prescriptionId, visitId, version: version + 1 });
    return;
  }
  await writeLines(tx, actor.tenantId, prescriptionId, left);
  await savedLines(tx, actor, prescriptionId, left.length);
}
