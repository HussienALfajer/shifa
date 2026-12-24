// A report being written, apart from React (slice A-08-07; spec A-08 criteria 19, 20, 47, 48): its
// answers by field, what of the visit goes where, and the paper as it would be printed with what is
// typed. What a field takes and what is still missing is the template's
// (`@shifa/clinical-templates/report`), the same the server checks.
import type { Schemas } from '@shifa/api-client-ts';
import { leaveOf, missingFields, writtenFields } from '@shifa/clinical-templates/report';

export type ReportDraft = Schemas['ReportDraft'];
export type ReportPageData = Schemas['ReportPage'];
export type ReportKind = ReportDraft['kind'];
export type Prefill = ReportDraft['prefill'];
export type Signing = ReportPageData['signing']['default'];
export type Answers = Readonly<Record<string, string>>;

export const answersOf = ({ answers }: Pick<ReportDraft, 'answers'>): Answers =>
  Object.fromEntries(answers.map((a) => [a.linkId, a.text]));

/** As the server keeps them: trimmed, without the empty ones. */
export const listOf = (answers: Answers): { linkId: string; text: string }[] =>
  Object.entries(answers)
    .map(([linkId, text]) => ({ linkId, text: text.trim() }))
    .filter(({ text }) => text !== '')
    .sort((a, b) => (a.linkId < b.linkId ? -1 : 1));

/** Two drafts that say the same have the same key. */
export const keyOf = (answers: Answers): string => JSON.stringify(listOf(answers));

export const missingOf = ({ template }: Pick<ReportDraft, 'template'>, answers: Answers) =>
  missingFields({ template, answers: listOf(answers) });

/** The page as it would be printed now; `number` once it has one. */
export function pageOf(
  read: ReportPageData,
  answers: Answers,
  signing: Signing,
  number: string | null = null,
): ReportPageData['page'] {
  const { page, report } = read;
  if (page.report === null) return page;
  const { template } = report;
  const written = writtenFields({ template, answers: listOf(answers) });
  return {
    ...page,
    number,
    signing,
    report: {
      ...page.report,
      answers: written.map(({ linkId, text }) => ({ linkId, text })),
      leave: report.kind === 'sick_leave' ? leaveOf(written) : null,
    },
  };
}

// ---- «خذ من زيارة اليوم» ----

export type TakePart = 'history' | 'findings' | 'diagnosis' | 'recommendation';
/** The sections of the visit's note each part is made of. */
const SECTIONS: Readonly<Record<TakePart, readonly string[]>> = {
  history: ['chief_complaint', 'present_illness'],
  findings: ['examination'],
  diagnosis: [],
  recommendation: ['plan', 'follow_up_advice'],
};

/** What the record has for `part`; empty when it has nothing. */
export function partOf(prefill: Prefill, part: TakePart): string {
  if (part === 'diagnosis') return prefill.diagnosesText.trim();
  return SECTIONS[part]
    .flatMap((id) => prefill.sections.filter((s) => s.linkId === id))
    .map((s) => s.text.trim())
    .filter((text) => text !== '')
    .join('\n');
}

/** Where `part` stands in what is written, on lines of its own; -1 when it does not. */
function placeOf(written: string, part: string): number {
  for (let at = written.indexOf(part); at !== -1; at = written.indexOf(part, at + 1)) {
    const end = at + part.length;
    const starts = at === 0 || written[at - 1] === '\n';
    if (starts && (end === written.length || written[end] === '\n')) return at;
  }
  return -1;
}

export const hasPart = (written: string, part: string) => placeOf(written, part) !== -1;

/** Pressed once it adds `part` under what is written; pressed again it takes its lines out. */
export function togglePart(written: string, part: string): string {
  const at = placeOf(written, part);
  if (at === -1) return written.trim() === '' ? part : `${written.trimEnd()}\n${part}`;
  const before = written.slice(0, at);
  const after = written.slice(at + part.length);
  // One line break goes with it: the one before it, or the one after when it comes first.
  return before === '' ? after.replace(/^\n/, '') : `${before.slice(0, -1)}${after}`;
}

// ---- The allergies a letter goes out over ----

/** What the doctor has read of the chart's allergies: sent with the issue of a referral. */
export const seenOf = ({ allergies, allergyState }: Prefill): Schemas['SeenAllergies'] => ({
  state: allergyState,
  allergies: allergies.map(({ historyItemId, revision }) => ({ historyItemId, revision })),
});

/** Two reads of the chart with the same allergies, each as it is worded, have the same key. */
export const allergyKey = ({ allergies, allergyState }: Prefill): string =>
  JSON.stringify([
    allergyState,
    allergies.map((a) => `${a.historyItemId}:${String(a.revision)}`).sort(),
  ]);

/** One line of words for the notice under the field. */
export const inOneLine = (text: string) =>
  text
    .split(/\n+/u)
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join('، ');
