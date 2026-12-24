// What a plan bundle holds (spec A-08 criteria 17, 46; slice A-08-05): its parts as they are sent,
// checked as a visit's own diagnoses and prescription lines are, taken from a visit of the doctor's
// own (never a word of its note), and shown with their drugs and diagnoses as they are now.
import { randomUUID } from 'node:crypto';
import {
  BUNDLE_RULES,
  type BundleDiagnosis,
  type BundleLine,
  type BundleParts,
  type BundlePartsInput,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { appointmentBranch } from '../scheduling/index.ts';
import type { KeptDiagnosis, KeptLine, KeptParts } from './bundles-store.ts';
import { diagnosesOf } from './diagnoses-store.ts';
import { assertSide, namedInput } from './diagnosis-input.ts';
import { type DiagnosisLists, namedOf, squashed } from './diagnosis-list.ts';
import { findDocument } from './documents-store.ts';
import type { DrugLists } from './drug-list.ts';
import { followUpOf } from './follow-ups.ts';
import { linesOf, type PrescriptionRow, prescriptionsOf } from './prescription-store.ts';
import {
  assertLines,
  contentOf,
  type DrugBook,
  drugBook,
  type LineSaid,
  saidOf,
} from './rx-lines.ts';
import type { VisitRow } from './visit-store.ts';

export interface PartLists {
  readonly lists: DiagnosisLists;
  readonly drugs: DrugLists;
}

const withId = <T extends object>(part: T) => ({ ...part, id: randomUUID() });

/** The parts sent, each with an id of its own; 400 for a diagnosis or a drug clinics never had. */
export async function keptOf(
  tx: Tx,
  { lists, drugs }: PartLists,
  parts: BundlePartsInput,
): Promise<KeptParts> {
  for (const [i, diagnosis] of parts.diagnoses.entries()) {
    const path = `body.parts.diagnoses.${String(i)}`;
    const named = await namedInput(tx, lists, diagnosis, path);
    if (diagnosis.laterality !== null) assertSide(lists, named, path);
  }
  assertLines(await drugBook(tx, drugs, parts.lines), parts.lines, 'body.parts.lines');
  const { advice, followUp } = parts;
  return {
    diagnoses: parts.diagnoses.map(withId),
    lines: parts.lines.map(withId),
    advice,
    followUp,
  };
}

/** The visit's last prescription that was not cancelled, a draft too. */
async function lastPrescription(tx: Tx, visitId: string): Promise<PrescriptionRow | undefined> {
  for (const row of (await prescriptionsOf(tx, visitId)).toReversed()) {
    const issued = row.documentId === null ? undefined : await findDocument(tx, row.documentId);
    if (issued?.state !== 'cancelled') return row;
  }
  return undefined;
}

/** «من هذه الزيارة»: its active diagnoses, its last prescription and its follow-up booked. */
export async function partsOfVisit(tx: Tx, visit: VisitRow): Promise<KeptParts> {
  const diagnoses = (await diagnosesOf(tx, visit.id))
    .filter((d) => d.status === 'active')
    .slice(0, BUNDLE_RULES.diagnosesMax)
    .map(({ kind, code, listVersion, text, laterality, certainty }) =>
      withId({ kind, code, listVersion, text, laterality, certainty }),
    );
  const rx = await lastPrescription(tx, visit.id);
  const lines = rx ? (await linesOf(tx, [rx.id])).map((row) => withId(saidOf(row))) : [];
  const branch = await appointmentBranch(tx, visit.branchId);
  if (!branch) throw new Error('a visit without its branch');
  const booked = (await followUpOf(tx, visit, branch.timeZone))?.interval ?? 'other';
  return {
    diagnoses,
    lines,
    advice: rx?.advice ?? null,
    followUp: booked === 'other' ? null : booked,
  };
}

export const isEmpty = ({ diagnoses, lines, advice, followUp }: KeptParts): boolean =>
  diagnoses.length === 0 && lines.length === 0 && advice === null && followUp === null;

export const diagnosisPart = (lists: DiagnosisLists, kept: KeptDiagnosis): BundleDiagnosis => ({
  ...namedOf(lists, kept),
  id: kept.id,
  laterality: kept.laterality,
  certainty: kept.certainty,
});

export const linePart = (book: DrugBook, { id, ...said }: KeptLine): BundleLine => ({
  id,
  ...contentOf(book, said),
});

export const partsView = (lists: DiagnosisLists, book: DrugBook, kept: KeptParts): BundleParts => ({
  diagnoses: kept.diagnoses.map((d) => diagnosisPart(lists, d)),
  lines: kept.lines.map((l) => linePart(book, l)),
  advice: kept.advice,
  followUp: kept.followUp,
});

/** Whether two lines are of the same drug, or of the same free text's name. */
export const sameLine = (a: LineSaid, b: LineSaid): boolean =>
  a.drug && b.drug
    ? a.drug.source === b.drug.source && a.drug.id === b.drug.id
    : a.freeText !== null &&
      b.freeText !== null &&
      squashed(a.freeText.name) === squashed(b.freeText.name);
