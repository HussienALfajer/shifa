// Shared shapes of the chart's history and its alerts (spec A-07 criteria 14, 15, 33, 35, 49; slice
// A-07-05; the A-07 screen contract's `AlertChip` and «التاريخ المرضي» rows), apart from the routes
// so a visit can carry them. Keys only for types, severities and sources; what a person typed or a
// curated list names is data.
import { z } from 'zod';
import { NamedDiagnosis } from './clinical-diagnosis-shapes.ts';
import { ClinicalAction, VisitState } from './clinical-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

/** `blood_group` (A-11b-04): what the patient said of it, in `text`. */
export const HistoryType = z
  .enum([
    'allergy',
    'chronic',
    'medication',
    'surgery',
    'family',
    'social',
    'pregnancy',
    'blood_group',
  ])
  .meta({ id: 'HistoryType' });
export type HistoryType = z.infer<typeof HistoryType>;

/** Recorded or confirmed by the clinic, or said by the patient and not confirmed yet (gap 19). */
export const HistorySource = z.enum(['clinic', 'self_reported']).meta({ id: 'HistorySource' });
export type HistorySource = z.infer<typeof HistorySource>;

export const AllergySeverity = z
  .enum(['mild', 'moderate', 'severe'])
  .meta({ id: 'AllergySeverity' });
export type AllergySeverity = z.infer<typeof AllergySeverity>;

/** «أكّده»: the doctor who confirmed a self-reported item. */
export const HistoryConfirmation = z
  .object({ byName: z.string().nullable(), at: Stamp })
  .meta({ id: 'HistoryConfirmation' });

/** «لم يعد قائماً»; `byName` null once they are no longer a member. */
export const HistoryEnding = z
  .object({ on: CalendarDate, reason: z.string(), byName: z.string().nullable() })
  .meta({ id: 'HistoryEnding' });

/** The same item on a chart merged into this one: its second source (criterion 46). */
export const HistoryOrigin = z
  .object({
    source: HistorySource,
    recordedByName: z.string().nullable(),
    recordedAt: Stamp,
    /** The merged chart's file number. */
    fileNumber: z.int().min(1).nullable(),
  })
  .meta({ id: 'HistoryOrigin' });

/**
 * One item of the history; the fields its type does not have are null. Allergy: `agent`,
 * `reaction`, `severity` (null: not known). Chronic: `disease`, `sinceYear`. Medication: `name`,
 * `dose`, `anticoagulant`. Surgery: `name`, `year`. Family and social: `text`. Pregnancy:
 * `expectedDate`.
 */
export const HistoryItem = z
  .object({
    id: z.uuid(),
    type: HistoryType,
    agent: z.string().nullable(),
    reaction: z.string().nullable(),
    severity: AllergySeverity.nullable(),
    disease: NamedDiagnosis.nullable(),
    sinceYear: z.int().nullable(),
    name: z.string().nullable(),
    dose: z.string().nullable(),
    anticoagulant: z.boolean().nullable(),
    year: z.int().nullable(),
    text: z.string().nullable(),
    expectedDate: CalendarDate.nullable(),
    /** «تنبيه». */
    flagged: z.boolean(),
    source: HistorySource,
    /** Null once they are no longer a member. */
    recordedByName: z.string().nullable(),
    recordedAt: Stamp,
    confirmed: HistoryConfirmation.nullable(),
    ended: HistoryEnding.nullable(),
    alsoFrom: z.array(HistoryOrigin),
    /** How often it was changed («سجل التعديلات»). */
    revisions: z.int().min(0),
    allowed: z.array(ClinicalAction),
    /** Sent back as `expectVersion`. */
    version: z.int().min(1),
  })
  .meta({ id: 'HistoryItem' });
export type HistoryItem = z.infer<typeof HistoryItem>;

export const AlertChipKind = z
  .enum([
    'allergy',
    'no_known_allergy',
    'allergy_not_recorded',
    'chronic',
    'anticoagulant',
    'pregnancy',
    'flagged',
  ])
  .meta({ id: 'AlertChipKind' });
export type AlertChipKind = z.infer<typeof AlertChipKind>;

/** Critical: a severe allergy, the only red. None: the two statements about allergies. */
export const AlertSeverity = z
  .enum(['critical', 'warning', 'info', 'none'])
  .meta({ id: 'AlertSeverity' });
export type AlertSeverity = z.infer<typeof AlertSeverity>;

/**
 * A chip of every clinical header, critical first (criteria 15, 33). `label`: the agent, disease,
 * medicine or note; null for pregnancy and the two allergy statements. `detail`: an allergy's
 * reaction, or a pregnancy's expected date (`YYYY-MM-DD`).
 */
export const AlertChip = z
  .object({
    kind: AlertChipKind,
    severity: AlertSeverity,
    label: z.string().nullable(),
    detail: z.string().nullable(),
    /**
     * With `allergy_not_recorded`: `self_reported` when the patient said «لا يوجد» and no doctor
     * confirmed it (A-11b-04), else null, as `historyItemId`.
     */
    source: HistorySource.nullable(),
    historyItemId: z.uuid().nullable(),
  })
  .meta({ id: 'AlertChip' });
export type AlertChip = z.infer<typeof AlertChip>;

/** A current medication as the cards show it. */
export const CurrentMedication = z
  .object({
    historyItemId: z.uuid(),
    name: z.string(),
    dose: z.string().nullable(),
    anticoagulant: z.boolean(),
    source: HistorySource,
    /** The issued prescription that added it (A-08-04); null for one typed in the history. */
    documentId: z.uuid().nullable(),
  })
  .meta({ id: 'CurrentMedication' });
export type CurrentMedication = z.infer<typeof CurrentMedication>;

/** A visit in the chart's timeline and cards. */
export const ChartVisit = z
  .object({
    visitId: z.uuid(),
    at: Stamp,
    visitType: z.string(),
    doctorMemberId: z.uuid(),
    doctorName: z.string(),
    state: VisitState,
    hasAddenda: z.boolean(),
    /** The first diagnosis' name; null without one. `diagnosisCount` says how many there are. */
    diagnosisLabel: z.string().nullable(),
    diagnosisCount: z.int().min(0),
    /** The file number of the merged chart it was written on; null for this chart's own (gap 17). */
    fromFileNumber: z.int().min(1).nullable(),
  })
  .meta({ id: 'ChartVisit' });
export type ChartVisit = z.infer<typeof ChartVisit>;

export const FileAllergy = z
  .object({
    historyItemId: z.uuid(),
    agent: z.string(),
    reaction: z.string().nullable(),
    severity: AllergySeverity.nullable(),
    source: HistorySource,
  })
  .meta({ id: 'FileAllergy' });

export const FileDisease = z
  .object({
    historyItemId: z.uuid(),
    name: z.string(),
    sinceYear: z.int().nullable(),
    source: HistorySource,
  })
  .meta({ id: 'FileDisease' });

/** «من الملف»: the chart beside a visit's note (criterion 35), active items only. */
export const VisitChartSummary = z
  .object({
    allergies: z.array(FileAllergy),
    /** «لا حساسية معروفة»; false with no allergies: never recorded. */
    noKnownAllergy: z.boolean(),
    chronic: z.array(FileDisease),
    medications: z.array(CurrentMedication),
    /** The last signed visit before this one. */
    lastVisit: ChartVisit.nullable(),
  })
  .meta({ id: 'VisitChartSummary' });
export type VisitChartSummary = z.infer<typeof VisitChartSummary>;
