// «ملف المريض · السجل السريري» (spec A-07 criteria 15, 16, 46–48, 51; slice A-07-05; the screen
// contract's rows), for `clinical.notes.view`. An owner whose clinical switch is off gets 403
// `forbidden` with `accessReason: clinical_toggle_off` (gap 18). Each read writes one audit row. A
// merged chart's id leads to the kept chart, which `patient` names.
import { z } from 'zod';
import { AttachmentSummary } from './clinical-attachment-shapes.ts';
import { DiagnosisListVisibility } from './clinical-diagnoses.ts';
import { Problem } from './clinical-diagnosis-shapes.ts';
import { ClinicalChartParams, HistoryReviewed } from './clinical-history.ts';
import { AlertChip, ChartVisit, CurrentMedication } from './clinical-history-shapes.ts';
import { DocumentHead } from './clinical-prescription-shapes.ts';
import { ClinicalAction, MouthAccess, PatientHead } from './clinical-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { VitalMark, VitalsSet } from './clinical-vital-shapes.ts';
import { defineContract } from './define.ts';
import { ConsentBrief } from './dental-consent-shapes.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();
const Id = z.uuid();

export const CHART_RULES = {
  lastVisits: 3,
  /** Readings of each vital in the trend. */
  trendMax: 10,
  timelinePage: 20,
} as const;

export const PatientAlerts = z
  .object({ patient: PatientHead, alerts: z.array(AlertChip) })
  .meta({ id: 'PatientAlerts' });
export type PatientAlerts = z.infer<typeof PatientAlerts>;

/** Every vital, weight and height too (no range, no mark), and BMI. */
export const TrendVital = z
  .enum(['systolic', 'diastolic', 'pulse', 'temperature', 'spo2', 'weight', 'height', 'bmi'])
  .meta({ id: 'TrendVital' });
export type TrendVital = z.infer<typeof TrendVital>;

export const VitalTrendPoint = z
  .object({
    takenAt: Stamp,
    value: z.string(),
    /** As stored with the reading. */
    mark: VitalMark.nullable(),
  })
  .meta({ id: 'VitalTrendPoint' });

/** One vital's last readings, oldest first, and the patient's range now (improvement 14). */
export const VitalTrend = z
  .object({
    vital: TrendVital,
    points: z.array(VitalTrendPoint),
    low: z.string().nullable(),
    high: z.string().nullable(),
  })
  .meta({ id: 'VitalTrend' });
export type VitalTrend = z.infer<typeof VitalTrend>;

export const ChartSummary = z
  .object({
    /** The active ones, newest first. */
    problems: z.array(Problem),
    medications: z.array(CurrentMedication),
    lastVisits: z.array(ChartVisit),
    /** Only the vitals ever taken. */
    vitalsTrend: z.array(VitalTrend),
    reviewedHistory: HistoryReviewed.nullable(),
    allowed: z.array(ClinicalAction),
    /** «الأسنان» on the chart (B-01-05); null: this clinic has no dental chart. */
    teeth: MouthAccess.nullable(),
  })
  .meta({ id: 'ChartSummary' });
export type ChartSummary = z.infer<typeof ChartSummary>;

/** `reports`: sick leaves, medical reports and referrals. */
export const TimelineType = z
  .enum(['all', 'visits', 'files', 'prescriptions', 'reports'])
  .meta({ id: 'TimelineType' });

export const TimelineQuery = z
  .object({
    type: TimelineType.default('all'),
    doctorId: z.uuid().optional(),
    /** `next` of the page before. */
    before: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z_[0-9a-f-]{36}$/)
      // A real instant and a real id: the shape alone lets a 13th month through.
      .refine((v) => Stamp.safeParse(v.slice(0, 24)).success && Id.safeParse(v.slice(25)).success)
      .optional(),
  })
  .meta({ id: 'TimelineQuery' });

export const TimelineItemKind = z
  .enum(['visit', 'attachment', 'document', 'consent'])
  .meta({ id: 'TimelineItemKind' });

export const TimelineItem = z
  .object({
    kind: TimelineItemKind,
    /** When the visit was opened, the file attached, the document issued, or the refusal recorded. */
    at: Stamp,
    /** With kind `visit`, null otherwise. */
    visit: ChartVisit.nullable(),
    /** With kind `attachment` (A-07-09), null otherwise. */
    attachment: AttachmentSummary.nullable(),
    /** With kind `document` (A-08-04), null otherwise. */
    document: DocumentHead.nullable(),
    /**
     * With a document of the kind `dental_consent`, as it stands now; and with kind `consent`, a refusal
     * nobody signed, which has no document (B-02-09). Null otherwise.
     */
    consent: ConsentBrief.nullable(),
    /** What an issued prescription names, as printed; empty for every other row. */
    drugs: z.array(z.string()),
  })
  .meta({ id: 'TimelineItem' });
export type TimelineItem = z.infer<typeof TimelineItem>;

export const TimelineDoctor = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'TimelineDoctor' });
export type TimelineDoctor = z.infer<typeof TimelineDoctor>;

export const ChartTimeline = z
  .object({
    /**
     * Newest first; visits and issued documents of the branches the member reads, and the chart's
     * attachments that are not hidden (with `doctorId`, those of that doctor's visits).
     */
    items: z.array(TimelineItem),
    /** Every doctor with a visit or a document on the chart, for the filter. */
    doctors: z.array(TimelineDoctor),
    /** The next page's `before`; null on the last. */
    next: z.string().nullable(),
  })
  .meta({ id: 'ChartTimeline' });
export type ChartTimeline = z.infer<typeof ChartTimeline>;

/** A visit read in its timeline row (improvement 13). */
export const VisitBrief = z
  .object({
    visitId: z.uuid(),
    chiefComplaint: z.string(),
    /** Every diagnosis' name, in the order added. */
    diagnoses: z.array(z.string()),
    /** The last set. */
    vitals: VitalsSet.nullable(),
  })
  .meta({ id: 'VisitBrief' });
export type VisitBrief = z.infer<typeof VisitBrief>;

export const Allergen = z
  .object({ id: z.string(), nameAr: z.string(), nameEn: z.string() })
  .meta({ id: 'Allergen' });

export const AllergenList = z
  .object({
    state: DiagnosisListVisibility,
    /** Empty while hidden: an allergy is typed. */
    items: z.array(Allergen),
  })
  .meta({ id: 'AllergenList' });
export type AllergenList = z.infer<typeof AllergenList>;

export const clinicalPatientAlerts = defineContract({
  operationId: 'clinicalPatientAlerts',
  method: 'GET',
  path: '/clinical/patients/:id/alerts',
  summary: 'The chart’s head and its alert chips, critical first',
  request: { params: ClinicalChartParams },
  responses: { 200: PatientAlerts, 404: ErrorEnvelope },
});

export const clinicalChartSummary = defineContract({
  operationId: 'clinicalChartSummary',
  method: 'GET',
  path: '/clinical/patients/:id/summary',
  summary: 'The chart’s cards: problems, medications, last visits, vitals trend',
  request: { params: ClinicalChartParams },
  responses: { 200: ChartSummary, 404: ErrorEnvelope },
});

export const clinicalChartTimeline = defineContract({
  operationId: 'clinicalChartTimeline',
  method: 'GET',
  path: '/clinical/patients/:id/timeline',
  summary: 'The chart’s visits, files and documents newest first, by page, by type and doctor',
  request: { params: ClinicalChartParams, query: TimelineQuery },
  responses: { 200: ChartTimeline, 404: ErrorEnvelope },
});

export const clinicalVisitBrief = defineContract({
  operationId: 'clinicalVisitBrief',
  method: 'GET',
  path: '/clinical/visits/:id/brief',
  summary: 'A visit in its timeline row (writes one `clinical.visit_viewed` audit row)',
  request: { params: VisitParams },
  responses: { 200: VisitBrief, 404: ErrorEnvelope },
});

export const clinicalAllergens = defineContract({
  operationId: 'clinicalAllergens',
  method: 'GET',
  path: '/clinical/lists/allergens',
  summary: 'The common agents of the allergy editor',
  responses: { 200: AllergenList },
});
