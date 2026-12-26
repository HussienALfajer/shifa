// The merge of two charts of one person (spec A-03 criteria 8, 34, 35; slice A-03-08; OD-139;
// contract rows of `A03Merge`). The owner picks the chart to keep (the older one by default), then
// for each differing identity field the value to keep; empty custom fields are filled from the
// other chart, a differing one keeps the kept chart's value (the preview says which are deleted),
// and treating doctors are joined. The other chart becomes merged: read-only, never
// deleted, and its number leads to the kept one. Paths and queries carry chart ids only.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { PatientCard } from './patient-card.ts';
import { PatientChartField } from './patient-fields.ts';
import { PatientChart, PatientIdParams } from './patients.ts';

/**
 * The identity fields a merge offers when they differ (criterion 34): `birthDate` carries its
 * estimate flag with it. The relation is not offered: the kept contact phone decides it.
 */
export const MERGE_FIELDS = [
  'givenName',
  'fatherName',
  'familyName',
  'motherName',
  'contactPhone',
  'secondPhone',
  'sex',
  'birthDate',
  'previousFileNumber',
] as const;
export const MergeField = z.enum(MERGE_FIELDS).meta({ id: 'MergeField' });
export type MergeField = z.infer<typeof MergeField>;

/** Which chart's value a field takes. */
export const MergeSide = z.enum(['keep', 'other']).meta({ id: 'MergeSide' });
export type MergeSide = z.infer<typeof MergeSide>;

/** `other` is the second chart; `keep` (one of the two) defaults to the older one. */
export const MergePreviewQuery = z
  .object({ other: z.uuid(), keep: z.uuid().optional() })
  .meta({ id: 'MergePreviewQuery' });
export type MergePreviewQuery = z.infer<typeof MergePreviewQuery>;

/** A chart of the preview: its card, when and where it was registered, and how often opened. */
export const MergePreviewCard = PatientCard.extend({
  createdAt: z.iso.datetime(),
  /** The branch it was registered in; null when none was recorded. */
  branchName: z.string().nullable(),
  /** Its `patient.chart_viewed` rows. */
  readCount: z.int().min(0),
}).meta({ id: 'MergePreviewCard' });
export type MergePreviewCard = z.infer<typeof MergePreviewCard>;

/**
 * One differing identity field: both values as stored (E.164 phones, `YYYY-MM-DD` dates, `male`
 * or `female`); for `birthDate`, whether each is estimated («~»).
 */
export const MergeDifference = z
  .object({
    field: MergeField,
    keepValue: z.string().nullable(),
    otherValue: z.string().nullable(),
    keepEstimated: z.boolean().optional(),
    otherEstimated: z.boolean().optional(),
  })
  .meta({ id: 'MergeDifference' });
export type MergeDifference = z.infer<typeof MergeDifference>;

/** A custom field the kept chart has empty and the other fills. */
export const MergeFilledField = z
  .object({ key: z.string(), label: z.string() })
  .meta({ id: 'MergeFilledField' });

/** A custom field both charts fill differently: the merge keeps `keep` and deletes `other`. */
export const MergeDroppedField = z
  .object({ keep: PatientChartField, other: PatientChartField })
  .meta({ id: 'MergeDroppedField' });
export type MergeDroppedField = z.infer<typeof MergeDroppedField>;

/** A treating doctor of the other chart only, who joins the kept chart. */
export const MergeJoinedDoctor = z.object({ name: z.string() }).meta({ id: 'MergeJoinedDoctor' });

/** The `updatedAt` of both charts as previewed, sent back with the merge (409 `stale`). */
export const MergeStamps = z
  .object({ keep: z.iso.datetime(), other: z.iso.datetime() })
  .meta({ id: 'MergeStamps' });
export type MergeStamps = z.infer<typeof MergeStamps>;

/**
 * What of the other chart's clinical record joins the kept one, as counts alone: the owner who
 * merges may not read it (A-07-05; contract "Existing API" 5).
 */
export const MergeClinicalCounts = z
  .object({
    visits: z.int().min(0),
    /** Its problem list, resolved ones too. */
    problems: z.int().min(0),
    /** Its history items, ended ones too. */
    history: z.int().min(0),
    /** Its attachments, hidden ones too (A-07-09). */
    attachments: z.int().min(0),
    /** Its issued documents, cancelled ones too (A-08-03). */
    documents: z.int().min(0),
  })
  .meta({ id: 'MergeClinicalCounts' });
export type MergeClinicalCounts = z.infer<typeof MergeClinicalCounts>;

/** Criteria 8, 34: what the merge would do, before the owner confirms it. */
export const PatientMergePreview = z
  .object({
    keep: MergePreviewCard,
    other: MergePreviewCard,
    /** The differing identity fields, in `MERGE_FIELDS` order. */
    differences: z.array(MergeDifference),
    /** Identity fields both charts hold alike. */
    sameCount: z.int().min(0),
    /** Custom fields the member may view that the kept chart has empty and the other fills. */
    fieldsFilled: z.array(MergeFilledField),
    /** Custom fields the member may view whose value on the other chart is deleted for good. */
    fieldsDropped: z.array(MergeDroppedField),
    /** How many more values go, of fields archived or that the member may not view: never named. */
    fieldsDroppedHidden: z.int().min(0),
    doctorsJoined: z.array(MergeJoinedDoctor),
    /** The kept chart's contact phone (E.164): the family it stays in by default. */
    familyPhone: z.string(),
    clinicalCounts: MergeClinicalCounts,
    expectedUpdatedAt: MergeStamps,
  })
  .meta({ id: 'PatientMergePreview' });
export type PatientMergePreview = z.infer<typeof PatientMergePreview>;

/** For each differing field, the side whose value is kept (absent: `keep`). */
export const MergeChoices = z.partialRecord(MergeField, MergeSide).meta({ id: 'MergeChoices' });
export type MergeChoices = z.infer<typeof MergeChoices>;

/** Criteria 8, 35: the other chart, the choices, and both stamps of the preview. */
export const PatientMergeRequest = z
  .object({ otherId: z.uuid(), choices: MergeChoices, expectedUpdatedAt: MergeStamps })
  .meta({ id: 'PatientMergeRequest' });
export type PatientMergeRequest = z.infer<typeof PatientMergeRequest>;

/** The kept chart's summary with the file numbers of every chart merged into it. */
export const PatientMergeResult = PatientChart.extend({
  mergedFileNumbers: z.array(z.int().min(1)),
}).meta({ id: 'PatientMergeResult' });
export type PatientMergeResult = z.infer<typeof PatientMergeResult>;

export const patientsMergePreview = defineContract({
  operationId: 'patientsMergePreview',
  method: 'GET',
  path: '/patients/:id/merge-preview',
  summary: 'Compare two charts before merging them',
  request: { params: PatientIdParams, query: MergePreviewQuery },
  // 400 `validation_failed` (`other` is this chart, or `keep` neither); 404 `not_found` (either
  // chart); 409 `patient_not_active` (either chart archived or merged).
  responses: {
    200: PatientMergePreview,
    400: ErrorEnvelope,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
  },
});

export const patientsMerge = defineContract({
  operationId: 'patientsMerge',
  method: 'POST',
  path: '/patients/:id/merge',
  summary: 'Merge another chart into this one; cannot be undone',
  request: { params: PatientIdParams, body: PatientMergeRequest },
  // 400 `validation_failed` (`otherId` is this chart); 404 `not_found` (either chart); 409
  // `patient_not_active` (either chart archived or merged), `stale` (either chart changed since
  // the preview; nothing merged).
  responses: {
    200: PatientMergeResult,
    400: ErrorEnvelope,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
  },
});
