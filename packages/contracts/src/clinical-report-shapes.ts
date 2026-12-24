// Shared shapes of medical reports (spec A-08 criteria 19, 20, 33, 47, 48; slice A-08-05; the A-08
// screen contract's «التقارير» rows), apart from the routes so the frozen document and the error
// envelope can carry them. A report is a versioned response to a template of
// `@shifa/clinical-templates/report`: its fields are named by `linkId`, and what each of them takes
// (words, a day, a number of days) is the template's. What a person typed is data.
import { z } from 'zod';
import {
  AllergyRecordState,
  DocumentNumber,
  ReplacedDocument,
} from './clinical-prescription-shapes.ts';
import { ClinicalAction } from './clinical-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const REPORT_RULES = {
  /** The longest field of any template (@shifa/clinical-templates says each one's own). */
  textMax: 4000,
  answersMax: 20,
  daysMin: 1,
  daysMax: 365,
  /** «أحلت إليهم مؤخرًا». */
  addresseesMax: 10,
} as const;

/** «إجازة مرضية», «تقرير طبي», «رسالة إحالة». */
export const ReportKind = z
  .enum(['sick_leave', 'medical_report', 'referral'])
  .meta({ id: 'ReportKind' });
export type ReportKind = z.infer<typeof ReportKind>;

/** The exact template version a report is written and printed under. */
export const ReportTemplate = z
  .object({ url: z.string(), version: z.int().min(1) })
  .meta({ id: 'ReportTemplate' });

/** A field with its text; a day is `YYYY-MM-DD` and a number its digits. Never empty. */
export const ReportAnswer = z
  .object({ linkId: z.string(), text: z.string() })
  .meta({ id: 'ReportAnswer' });
export type ReportAnswer = z.infer<typeof ReportAnswer>;

/** «من … إلى … ضمنًا، أول يوم بعدها …» (criteria 20, 48). */
export const LeaveSpan = z
  .object({
    from: CalendarDate,
    /** The last day of it, itself a day off. */
    to: CalendarDate,
    days: z.int().min(REPORT_RULES.daysMin).max(REPORT_RULES.daysMax),
    firstDayAfter: CalendarDate,
  })
  .meta({ id: 'LeaveSpan' });
export type LeaveSpan = z.infer<typeof LeaveSpan>;

/** A section the visit's note has, to take into a field. */
export const PrefillSection = z
  .object({ linkId: z.string(), text: z.string() })
  .meta({ id: 'ReportPrefillSection' });
/** A recorded allergy as a referral says it; `agent` alone is what a letter must not leave out. */
export const PrefillAllergy = z
  .object({
    historyItemId: z.uuid(),
    agent: z.string(),
    text: z.string(),
    /** Moves with each change of the item. */
    revision: z.int().min(0),
  })
  .meta({ id: 'ReportPrefillAllergy' });

/** What the record offers now, for the doctor to take: nothing of it is in the report by itself. */
export const ReportPrefill = z
  .object({
    /** The visit's written sections in the note's order; none without a visit. */
    sections: z.array(PrefillSection),
    /** The visit's diagnoses as they are printed; without a visit, the chart's active problems. */
    diagnoses: z.array(z.string()),
    /** «الأدوية الحالية», each with its dose. */
    medications: z.array(z.string()),
    allergies: z.array(PrefillAllergy),
    allergyState: AllergyRecordState,
    /** The three as a referral's fields take them. */
    diagnosesText: z.string(),
    medicationsText: z.string(),
    allergiesText: z.string(),
  })
  .meta({ id: 'ReportPrefill' });
export type ReportPrefill = z.infer<typeof ReportPrefill>;

/** An A-03 field printed on reports (criterion 33); a prescription has none. */
export const FrozenField = z
  .object({ label: z.string(), value: z.string() })
  .meta({ id: 'FrozenField' });
export type FrozenField = z.infer<typeof FrozenField>;

/** An issued leave some of whose days are this one's (improvement 11); it stops nothing. */
export const LeaveOverlap = z
  .object({
    documentId: z.uuid(),
    number: DocumentNumber,
    doctorName: z.string(),
    from: CalendarDate,
    to: CalendarDate,
  })
  .meta({ id: 'LeaveOverlap' });
export type LeaveOverlap = z.infer<typeof LeaveOverlap>;

export const ReportWarningKey = z
  .enum(['starts_before_issue', 'allergy_omitted'])
  .meta({ id: 'ReportWarningKey' });
/** `agents`: with `allergy_omitted`, the recorded allergies the letter does not name. */
export const ReportWarning = z
  .object({ key: ReportWarningKey, agents: z.array(z.string()) })
  .meta({ id: 'ReportWarning' });
export type ReportWarning = z.infer<typeof ReportWarning>;

/** The visit a report is written from. */
export const ReportVisit = z
  .object({
    id: z.uuid(),
    /** Its day in its branch. */
    day: CalendarDate,
    /** The doctor writing the report is the visit's. */
    own: z.boolean(),
  })
  .meta({ id: 'ReportVisit' });
export type ReportVisit = z.infer<typeof ReportVisit>;

export const ReportDraft = z
  .object({
    id: z.uuid(),
    kind: ReportKind,
    patientId: z.uuid(),
    visit: ReportVisit.nullable(),
    template: ReportTemplate,
    answers: z.array(ReportAnswer),
    prefill: ReportPrefill,
    /** What is printed beside the patient's name, as the doctor may see it. */
    customFields: z.array(FrozenField),
    /** Of a sick leave with its days: null until then. */
    leave: LeaveSpan.nullable(),
    overlaps: z.array(LeaveOverlap),
    warnings: z.array(ReportWarning),
    /** Fields it cannot be issued without; of a choice (one section at least) all of them. */
    missing: z.array(z.string()),
    /** The cancelled document it is written instead of. */
    replaces: ReplacedDocument.nullable(),
    version: z.int().min(1),
    updatedAt: Stamp,
    allowed: z.array(ClinicalAction),
  })
  .meta({ id: 'ReportDraft' });
export type ReportDraft = z.infer<typeof ReportDraft>;

/** What an issued report prints under its title. */
export const ReportContent = z
  .object({
    template: ReportTemplate,
    /** In the template's order, those written. */
    answers: z.array(ReportAnswer),
    /** Null for one written from the chart. */
    visitDay: CalendarDate.nullable(),
    /** The visit was the issuing doctor's own: «راجعتني», otherwise «راجعت العيادة». */
    ownVisit: z.boolean(),
    leave: LeaveSpan.nullable(),
  })
  .meta({ id: 'ReportContent' });
export type ReportContent = z.infer<typeof ReportContent>;
