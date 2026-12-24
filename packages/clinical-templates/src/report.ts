// The published report templates (spec A-08 criteria 19–21, 47, 48; slice A-08-05), on their own
// subpath (`@shifa/clinical-templates/report`): sick leave, medical report and referral letter over
// the engine the visit note uses. The API, the report screen and the paper read the same version, so
// what is checked is what is drawn and printed.
import {
  type TemplateDefinition,
  TemplateError,
  type TemplateRef,
  type TemplateSection,
} from './definition.ts';
import { type AnswerProblem, createEngine, type NoteAnswer, type NoteResponse } from './engine.ts';
import type { ReportKind } from './report-wording.ts';

export type { ReportKind } from './report-wording.ts';

/** `text`: paragraphs. `line`: one line. `day`: `YYYY-MM-DD`. `count`: whole days. */
export type ReportFieldType = 'text' | 'line' | 'day' | 'count';

export interface ReportSection extends TemplateSection {
  readonly type: ReportFieldType;
}

export interface ReportDefinition extends TemplateDefinition {
  readonly kind: ReportKind;
  readonly sections: readonly ReportSection[];
  /** It is not issued without one field of each group. */
  readonly required: readonly (readonly string[])[];
}

/** Every linkId ever published with its one meaning, apart from the note's. Never change one. */
export const REPORT_LINK_IDS: Readonly<Record<string, string>> = {
  leave_start: 'the first day of the leave',
  leave_days: 'the whole days of the leave, the first and the last among them',
  employer: 'the employer or school the leave is for',
  addressee: 'to whom the report or letter is written',
  reason: 'why the leave is given or the patient referred',
  diagnosis: 'the diagnosis as the reader of the paper may see it',
  history: 'the history of the condition, for the reader of the report',
  findings: 'what was found on examination and tests, for the reader of the report',
  recommendation: 'what the doctor recommends to the reader of the report',
  summary: 'the case in short, for the doctor referred to',
  medications: 'the current medications as the letter names them',
  allergies: 'the allergies as the letter names them',
  closing: 'the closing words of the report',
};

const text = (linkId: string, maxLength = 2000): ReportSection => ({
  linkId,
  maxLength,
  type: 'text',
});
const line = (linkId: string, maxLength = 120): ReportSection => ({
  linkId,
  maxLength,
  type: 'line',
});

export const SICK_LEAVE_V1: ReportDefinition = {
  url: 'shifa:core/sick-leave',
  version: 1,
  kind: 'sick_leave',
  sections: [
    { linkId: 'leave_start', maxLength: 10, type: 'day' },
    { linkId: 'leave_days', maxLength: 3, type: 'count' },
    line('employer'),
    text('reason', 500),
    // Left out until the doctor ticks it (criterion 20).
    text('diagnosis', 500),
    text('closing', 500),
  ],
  required: [['leave_start'], ['leave_days']],
};

export const MEDICAL_REPORT_V1: ReportDefinition = {
  url: 'shifa:core/medical-report',
  version: 1,
  kind: 'medical_report',
  sections: [
    line('addressee'),
    text('history', 4000),
    text('findings', 4000),
    text('diagnosis'),
    text('recommendation'),
    text('closing', 500),
  ],
  required: [['addressee'], ['history', 'findings', 'diagnosis', 'recommendation']],
};

export const REFERRAL_V1: ReportDefinition = {
  url: 'shifa:core/referral',
  version: 1,
  kind: 'referral',
  sections: [
    line('addressee'),
    text('reason'),
    text('summary', 4000),
    text('medications', 4000),
    text('allergies', 4000),
    text('closing', 500),
  ],
  required: [['addressee'], ['reason'], ['allergies']],
};

/** Every published version, oldest first. Add; never edit one (test/engine.test.ts). */
export const PUBLISHED_REPORTS: readonly ReportDefinition[] = [
  SICK_LEAVE_V1,
  MEDICAL_REPORT_V1,
  REFERRAL_V1,
];

const engine = createEngine(PUBLISHED_REPORTS, REPORT_LINK_IDS);

/** The version a new report of `kind` is written with. */
export function reportTemplate(kind: ReportKind): ReportDefinition {
  const versions = PUBLISHED_REPORTS.filter((r) => r.kind === kind);
  const newest = versions.reduce<ReportDefinition | undefined>(
    (best, r) => (best && best.version > r.version ? best : r),
    undefined,
  );
  if (!newest) throw new TemplateError(`${kind} has no published template`);
  return newest;
}

/** The published version `ref`; throws TemplateError when it was never published. */
export function reportDefinition(ref: TemplateRef): ReportDefinition {
  const found = PUBLISHED_REPORTS.find((r) => r.url === ref.url && r.version === ref.version);
  if (!found)
    throw new TemplateError(`${ref.url}|${String(ref.version)} is not a published report`);
  return found;
}

// ---- Days ----

const DAY_MS = 86_400_000;
const FIRST_DAY = '2000-01-01';
const LAST_DAY = '2100-12-31';
export const LEAVE_DAYS_MAX = 365;

/** The day `days` after `day`; both `YYYY-MM-DD`. */
export const addDays = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < FIRST_DAY || value > LAST_DAY) return false;
  const at = Date.parse(`${value}T00:00:00Z`);
  // 30 February parses as 2 March in some engines and not at all in others.
  return !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === value;
}

const isDays = (value: string): boolean =>
  /^[1-9]\d{0,2}$/.test(value) && Number(value) <= LEAVE_DAYS_MAX;

/** Why a field is refused; `day_range` and `days_range` are the two of a sick leave. */
export type ReportProblem = AnswerProblem | 'day_range' | 'days_range';

/** What is wrong with one field, or null; an empty one is never wrong, only missing. */
export function reportProblem(ref: TemplateRef, answer: NoteAnswer): ReportProblem | null {
  const section = reportDefinition(ref).sections.find((s) => s.linkId === answer.linkId);
  if (!section) return 'unknown_link_id';
  if (answer.text === '') return null;
  if (section.type === 'day') return isDay(answer.text) ? null : 'day_range';
  if (section.type === 'count') return isDays(answer.text) ? null : 'days_range';
  return engine.answerProblem(ref, answer.linkId, answer.text);
}

const written = (answers: readonly NoteAnswer[], linkId: string): string =>
  answers.find((a) => a.linkId === linkId)?.text.trim() ?? '';

/** The fields without which it is not issued; of a group, all of them when none is written. */
export function missingFields({ template, answers }: NoteResponse): string[] {
  return reportDefinition(template)
    .required.filter((group) => group.every((linkId) => written(answers, linkId) === ''))
    .flat();
}

/** The written fields in the template's order, each with its type. */
export function writtenFields({
  template,
  answers,
}: NoteResponse): (ReportSection & { text: string })[] {
  return reportDefinition(template)
    .sections.map((s) => ({ ...s, text: written(answers, s.linkId) }))
    .filter((s) => s.text !== '');
}

export interface Leave {
  readonly from: string;
  /** The last day of it, itself a day off. */
  readonly to: string;
  readonly days: number;
  readonly firstDayAfter: string;
}

/** The leave its two fields say, or null while one is missing or wrong (criteria 20, 48). */
export function leaveOf(answers: readonly NoteAnswer[]): Leave | null {
  const from = written(answers, 'leave_start');
  const days = written(answers, 'leave_days');
  if (!isDay(from) || !isDays(days)) return null;
  const count = Number(days);
  return {
    from,
    to: addDays(from, count - 1),
    days: count,
    firstDayAfter: addDays(from, count),
  };
}

/** «يوم واحد», «يومان», «5 أيام», «14 يومًا». After «مدتها» the dual is in the nominative. */
export function daysInWords(days: number): string {
  if (days === 1) return 'يوم واحد';
  if (days === 2) return 'يومان';
  const rest = days % 100;
  if (rest >= 3 && rest <= 10) return `${String(days)} أيام`;
  return `${String(days)} ${rest >= 11 ? 'يومًا' : 'يوم'}`;
}
