// What the record offers a report and what it warns of (spec A-08 criteria 19, 20, 33, 47, 48; slice
// A-08-05), read as the record is now: the visit's written sections and diagnoses, the current
// medications and the allergies, as a referral says them. Offered and warned of, never written into
// a report but for the fields one starts with; a warning stops nothing.
import { renderNote } from '@shifa/clinical-templates/note';
import { reportProblem, reportTemplate } from '@shifa/clinical-templates/report';
import type {
  AllergyRecordState,
  LeaveOverlap,
  LeaveSpan,
  ReportAnswer,
  ReportContent,
  ReportKind,
  ReportPrefill,
  ReportWarning,
  SeenAllergies,
} from '@shifa/contracts';
import { clinicalDocument, membership, type Tx } from '@shifa/db';
import { and, desc, eq, sql } from 'drizzle-orm';
import { fileOf } from './alerts.ts';
import { activeProblems, currentDiagnosesOf } from './diagnoses-store.ts';
import { type DiagnosisLists, namedOf, squashed } from './diagnosis-list.ts';
import { printedDiagnosis } from './document-page.ts';
import { numberOf } from './documents-store.ts';
import { activeHistory } from './history-store.ts';
import type { ReportRow } from './reports-store.ts';
import { type ClinicalWho, mayRead } from './visit-access.ts';
import { sectionsOf, type VisitRow } from './visit-store.ts';

const SEVERITY = { mild: 'خفيفة', moderate: 'متوسطة', severe: 'شديدة' } as const;
const NO_MEDICATIONS = 'لا أدوية مسجّلة.';
const ALLERGIES_NONE = { none_known: 'لا حساسية معروفة.', not_recorded: 'لم تُسجَّل.' } as const;

async function visitSections(tx: Tx, visit: VisitRow): Promise<ReportPrefill['sections']> {
  const template = { url: visit.templateUrl, version: visit.templateVersion };
  const written = await sectionsOf(tx, visit.id);
  return renderNote({ template, answers: [...written.values()] })
    .filter((s) => s.text.trim() !== '')
    .map(({ linkId, text }) => ({ linkId, text }));
}

/** `visit`: one the member reads; null for the chart alone. */
export async function prefillOf(
  tx: Tx,
  lists: DiagnosisLists,
  chartId: string,
  visit: VisitRow | null,
): Promise<ReportPrefill> {
  const history = await activeHistory(tx, chartId);
  const revisions = new Map(history.map((h) => [h.id, h.revisions]));
  const file = fileOf(lists, history);
  const found =
    visit === null ? await activeProblems(tx, chartId) : await currentDiagnosesOf(tx, visit.id);
  const diagnoses = found.map((d) => printedDiagnosis({ ...d, ...namedOf(lists, d) }));
  const medications = file.medications.map(({ name, dose }) =>
    dose === null ? name : `${name}، ${dose}`,
  );
  const allergies = file.allergies.map(({ historyItemId, agent, reaction, severity }) => {
    const more = [severity === null ? null : SEVERITY[severity], reaction].filter(
      (m) => m !== null,
    );
    return {
      historyItemId,
      agent,
      text: more.length === 0 ? agent : `${agent}: ${more.join('، ')}`,
      revision: revisions.get(historyItemId) ?? 0,
    };
  });
  const allergyState: AllergyRecordState =
    allergies.length > 0 ? 'recorded' : file.noKnownAllergy ? 'none_known' : 'not_recorded';
  return {
    sections: visit === null ? [] : await visitSections(tx, visit),
    diagnoses,
    medications,
    allergies,
    allergyState,
    diagnosesText: diagnoses.join('، '),
    medicationsText: medications.length === 0 ? NO_MEDICATIONS : medications.join('\n'),
    allergiesText:
      allergyState === 'recorded'
        ? allergies.map((a) => a.text).join('\n')
        : ALLERGIES_NONE[allergyState],
  };
}

/** What a report starts with (criteria 19, 47): never a diagnosis, nor a word of the note. */
export function startingAnswers(
  kind: ReportKind,
  prefill: ReportPrefill,
  today: string,
): ReportAnswer[] {
  const answers: Readonly<Record<ReportKind, ReportAnswer[]>> = {
    sick_leave: [{ linkId: 'leave_start', text: today }],
    medical_report: [{ linkId: 'addressee', text: 'من يهمّه الأمر' }],
    referral: [
      { linkId: 'medications', text: prefill.medicationsText },
      { linkId: 'allergies', text: prefill.allergiesText },
    ],
  };
  const template = reportTemplate(kind);
  // A list too long for its field is left out whole, so the letter never says part of it.
  return answers[kind].filter((a) => reportProblem(template, a) === null);
}

/** The patient's issued leaves that share a day with `leave`, newest first (improvement 11). */
export async function overlapsOf(
  tx: Tx,
  who: ClinicalWho,
  chartId: string,
  leave: LeaveSpan | null,
): Promise<LeaveOverlap[]> {
  if (leave === null) return [];
  const { id, year, sequence, branchId, issuedAt, patientId, kind, state, content } =
    clinicalDocument;
  const rows = await tx
    .select({
      id,
      year,
      sequence,
      branchId,
      doctorName: membership.displayName,
      leave: sql<ReportContent['leave']>`${content} -> 'report' -> 'leave'`,
    })
    .from(clinicalDocument)
    .innerJoin(membership, eq(membership.id, clinicalDocument.doctorMemberId))
    .where(and(eq(patientId, chartId), eq(kind, 'sick_leave'), eq(state, 'issued')))
    .orderBy(desc(issuedAt), desc(id));
  return rows.flatMap((row) => {
    const other = row.leave;
    if (other === null || other.from > leave.to || other.to < leave.from) return [];
    if (!mayRead(who, row.branchId)) return [];
    const { doctorName } = row;
    return [
      { documentId: row.id, number: numberOf(row), doctorName, from: other.from, to: other.to },
    ];
  });
}

/**
 * Whether the doctor read the allergies the chart has now, each as it is worded now: a referral is
 * not issued past one recorded since. The other kinds say nothing of them.
 */
export function sawAllergies(
  kind: ReportKind,
  { allergies, allergyState }: ReportPrefill,
  seen: SeenAllergies | undefined,
): boolean {
  if (kind !== 'referral') return true;
  if (seen?.state !== allergyState || seen.allergies.length !== allergies.length) return false;
  const read = new Map(seen.allergies.map((a) => [a.historyItemId, a.revision]));
  return allergies.every((a) => read.get(a.historyItemId) === a.revision);
}

const answerOf = (answers: readonly ReportAnswer[], linkId: string): string =>
  answers.find((a) => a.linkId === linkId)?.text ?? '';

/** Shown beside the field; none of them stops the issue (criteria 20, 47). */
export function warningsOf(
  { kind, answers }: Pick<ReportRow, 'kind' | 'answers'>,
  { allergies }: ReportPrefill,
  today: string,
): ReportWarning[] {
  if (kind === 'sick_leave') {
    const start = answerOf(answers, 'leave_start');
    return start !== '' && start < today ? [{ key: 'starts_before_issue', agents: [] }] : [];
  }
  if (kind !== 'referral') return [];
  const said = squashed(answerOf(answers, 'allergies'));
  const omitted = allergies.map((a) => a.agent).filter((agent) => !said.includes(squashed(agent)));
  return omitted.length === 0 ? [] : [{ key: 'allergy_omitted', agents: [...new Set(omitted)] }];
}
