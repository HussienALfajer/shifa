// A report's answers as they are sent and kept (spec A-08 criterion 48; slice A-08-05): each field
// checked by its template's own version, kept once written, in the template's order. They are the
// patient's record: a refusal names the field, never what was in it.
import { reportProblem, writtenFields } from '@shifa/clinical-templates/report';
import type { ReportAnswer, ValidationIssue } from '@shifa/contracts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import type { ReportRow } from './reports-store.ts';

/** Whether `sent` says what is held, in whatever order; an empty field is none. */
export function saysTheSame(sent: readonly ReportAnswer[], held: readonly ReportAnswer[]): boolean {
  const written = sent.filter((a) => a.text !== '');
  const texts = new Map(held.map((a) => [a.linkId, a.text]));
  return written.length === held.length && written.every((a) => texts.get(a.linkId) === a.text);
}

/** The answers as they are kept: written ones, in the template's order. 400 for one it refuses. */
export function answersFor(
  row: Pick<ReportRow, 'templateUrl' | 'templateVersion'>,
  sent: readonly ReportAnswer[],
): ReportAnswer[] {
  const template = { url: row.templateUrl, version: row.templateVersion };
  const issues = sent.flatMap((answer, i): ValidationIssue[] => {
    const reason = reportProblem(template, answer);
    if (reason === null) return [];
    // A name no template has is what was sent: only its place is answered.
    const at = reason === 'unknown_link_id' ? String(i) : answer.linkId;
    return [{ path: `body.answers.${at}`, code: 'custom', reason }];
  });
  if (issues.length > 0) throw new RequestValidationError(issues);
  return writtenFields({ template, answers: sent }).map(({ linkId, text }) => ({ linkId, text }));
}
