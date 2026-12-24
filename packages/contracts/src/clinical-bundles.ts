// «باقات الخطة» (spec A-08 criteria 17, 18, 45, 46; slice A-08-05; the screen contract's «قوالبي وباقاتي»
// and «تطبيق باقة» rows).
// * A bundle is a doctor's own set of diagnoses, prescription lines, advice for the plan and a
//   follow-up, under a name. It names no patient. Shared, the clinic's other doctors use or copy it;
//   only its owner changes it, and it stays usable once they left.
// * Applying one writes to the doctor's own draft visit what they ticked, in one transaction, and
//   only adds: words go after the plan's, what is there already is not repeated, the lines join a
//   draft prescription, the follow-up is proposed. All of it or nothing.
// * It is undone whole, until something it added was changed or the visit was signed.
import { z } from 'zod';
import { BundleFollowUp, PlannedFollowUp } from './clinical-bundle-shapes.ts';
import { DIAGNOSIS_RULES } from './clinical-diagnoses.ts';
import {
  Certainty,
  Diagnosis,
  DiagnosisKind,
  Laterality,
  NamedDiagnosis,
} from './clinical-diagnosis-shapes.ts';
import {
  LineSafety,
  PRESCRIPTION_RULES,
  Prescription,
  PrescriptionDraft,
  RxLineContent,
  RxTemplateLineInput,
  rxText,
} from './clinical-prescription-shapes.ts';
import { ExpectVersionQuery } from './clinical-prescriptions.ts';
import { ClinicalAction, VisitPlannedFollowUp, VisitSection } from './clinical-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();

export const BUNDLE_RULES = {
  /** Per doctor. */
  bundlesMax: 100,
  nameMax: 80,
  diagnosesMax: 10,
  adviceMax: 2000,
  /** Lists a member opens; each holds every part of every bundle. */
  listsPerMinute: 60,
} as const;

/** The parts of a bundle that are one thing: what is ticked is these, and the ids of the others. */
export const ADVICE_PART = 'advice';
export const FOLLOW_UP_PART = 'follow_up';

// ---- A bundle ----

export const BundleDiagnosis = NamedDiagnosis.extend({
  id: z.uuid(),
  laterality: Laterality.nullable(),
  certainty: Certainty,
}).meta({ id: 'BundleDiagnosis' });
export type BundleDiagnosis = z.infer<typeof BundleDiagnosis>;
/** `drug.state` marks an archived or withdrawn one. */
export const BundleLine = RxLineContent.extend({ id: z.uuid() }).meta({ id: 'BundleLine' });
export type BundleLine = z.infer<typeof BundleLine>;
export const BundleParts = z
  .object({
    diagnoses: z.array(BundleDiagnosis),
    lines: z.array(BundleLine),
    advice: z.string().nullable(),
    followUp: BundleFollowUp.nullable(),
  })
  .meta({ id: 'BundleParts' });
export type BundleParts = z.infer<typeof BundleParts>;

/** `active` false once they left the clinic. */
export const BundleOwner = z
  .object({ name: z.string(), active: z.boolean() })
  .meta({ id: 'BundleOwner' });
export const PlanBundle = z
  .object({
    id: z.uuid(),
    name: z.string(),
    owner: BundleOwner,
    /** It is the member's own. */
    own: z.boolean(),
    shared: z.boolean(),
    parts: BundleParts,
    /** By everyone who applied it. */
    useCount: z.int().min(0),
    lastUsedAt: Stamp.nullable(),
    version: z.int().min(1),
    allowed: z.array(ClinicalAction),
  })
  .meta({ id: 'PlanBundle' });
export type PlanBundle = z.infer<typeof PlanBundle>;

/** `shared`: those of the clinic's other doctors. */
export const BundleScope = z.enum(['mine', 'shared']).meta({ id: 'BundleScope' });
export const BundlesQuery = z.object({ scope: BundleScope }).meta({ id: 'BundlesQuery' });
export const PlanBundles = z
  .object({
    /** The most used first, then the last used. */
    items: z.array(PlanBundle),
    /** How many of one's own. */
    limit: z.int().min(1),
  })
  .meta({ id: 'PlanBundles' });
export type PlanBundles = z.infer<typeof PlanBundles>;

// ---- What it is sent as ----

/** PostgreSQL text holds no NUL character, and its JSON no half of a surrogate pair. */
const typed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !t.includes('\u0000') && t.isWellFormed());

/** `code` and `listVersion` with kind `list`, `text` with free text; the others null. */
export const BundleDiagnosisInput = z
  .strictObject({
    kind: DiagnosisKind,
    code: z
      .string()
      .regex(/^[A-Z][0-9]{2}(\.[0-9])?$/)
      .nullable(),
    listVersion: z.string().min(1).max(20).nullable(),
    text: typed(DIAGNOSIS_RULES.textMax).nullable(),
    laterality: Laterality.nullable(),
    certainty: Certainty,
  })
  .refine(
    ({ kind, code, listVersion, text }) =>
      kind === 'list'
        ? code !== null && listVersion !== null && text === null
        : text !== null && code === null && listVersion === null,
    { path: ['kind'] },
  )
  .meta({ id: 'BundleDiagnosisInput' });
export type BundleDiagnosisInput = z.infer<typeof BundleDiagnosisInput>;

export const BundlePartsInput = z
  .strictObject({
    diagnoses: z.array(BundleDiagnosisInput).max(BUNDLE_RULES.diagnosesMax),
    lines: z.array(RxTemplateLineInput).refine((l) => l.length <= PRESCRIPTION_RULES.linesMax, {
      params: { reason: 'too_many_lines' },
    }),
    advice: typed(BUNDLE_RULES.adviceMax).nullable(),
    followUp: BundleFollowUp.nullable(),
  })
  .refine(
    ({ diagnoses, lines, advice, followUp }) =>
      diagnoses.length > 0 || lines.length > 0 || advice !== null || followUp !== null,
    { params: { reason: 'empty_bundle' } },
  )
  .meta({ id: 'BundlePartsInput' });
export type BundlePartsInput = z.infer<typeof BundlePartsInput>;

const bundleName = rxText(BUNDLE_RULES.nameMax);

/** One of `parts` and `fromVisitId`. */
export const AddBundleRequest = z
  .strictObject({
    commandId: z.uuid(),
    name: bundleName,
    shared: z.boolean(),
    parts: BundlePartsInput.optional(),
    /**
     * «من هذه الزيارة»: one's own visit's diagnoses, its last prescription's lines and advice, and
     * the follow-up booked from it when that is a usual interval. Never the note.
     */
    fromVisitId: z.uuid().optional(),
  })
  .refine((b) => (b.parts === undefined) !== (b.fromVisitId === undefined), { path: ['parts'] })
  .meta({ id: 'AddBundleRequest' });
export type AddBundleRequest = z.infer<typeof AddBundleRequest>;

export const ChangeBundleRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    name: bundleName,
    shared: z.boolean(),
    parts: BundlePartsInput,
  })
  .meta({ id: 'ChangeBundleRequest' });
export type ChangeBundleRequest = z.infer<typeof ChangeBundleRequest>;

export const BundleParams = z.object({ id: z.uuid() }).meta({ id: 'BundleParams' });
export const CopyBundleRequest = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'CopyBundleRequest' });

// ---- Applying one ----

export const BundlePreviewRequest = z
  .strictObject({ bundleId: z.uuid() })
  .meta({ id: 'BundlePreviewRequest' });

/** `already`: the visit has it, so it is not added again. */
export const PreviewDiagnosis = BundleDiagnosis.extend({ already: z.boolean() }).meta({
  id: 'BundlePreviewDiagnosis',
});
/** `already`: the draft prescription has this medicine, so it is not added again. */
export const PreviewLine = BundleLine.extend({
  already: z.boolean(),
  /** The check against the chart now: a match is left unticked, a related drug is warned of. */
  safety: LineSafety,
}).meta({ id: 'BundlePreviewLine' });
export const PreviewAdvice = z
  .object({
    text: z.string(),
    /** The plan says it on lines of its own, so it is not added again. */
    already: z.boolean(),
    /** False: the plan would be longer than the note takes, so it cannot be ticked. */
    fits: z.boolean(),
  })
  .meta({ id: 'BundlePreviewAdvice' });
export const PreviewFollowUp = z
  .object({
    planned: PlannedFollowUp,
    /** The one picked in the visit or proposed by an earlier bundle, which this one replaces. */
    replaces: VisitPlannedFollowUp.nullable(),
  })
  .meta({ id: 'BundlePreviewFollowUp' });
export const BundlePreview = z
  .object({
    bundleId: z.uuid(),
    name: z.string(),
    /** Sent back when it is applied. */
    bundleVersion: z.int().min(1),
    /** The visit's, sent back as `expectVersion`. */
    visitVersion: z.int().min(1),
    diagnoses: z.array(PreviewDiagnosis),
    lines: z.array(PreviewLine),
    advice: PreviewAdvice.nullable(),
    followUp: PreviewFollowUp.nullable(),
    /** The draft the lines would join; null: a new one is begun. */
    prescription: PrescriptionDraft.nullable(),
    /** How many more lines that prescription takes. */
    linesLeft: z.int().min(0),
  })
  .meta({ id: 'BundlePreview' });
export type BundlePreview = z.infer<typeof BundlePreview>;

export const ApplyBundleRequest = z
  .strictObject({
    commandId: z.uuid(),
    bundleId: z.uuid(),
    /** The version the doctor read. */
    bundleVersion: z.int().min(1),
    /** The visit's. */
    expectVersion: z.int().min(1),
    /** The ids of the ticked diagnoses and lines, `advice` and `follow_up`. */
    parts: z
      .array(z.union([z.uuid(), z.literal(ADVICE_PART), z.literal(FOLLOW_UP_PART)]))
      .min(1)
      .max(BUNDLE_RULES.diagnosesMax + PRESCRIPTION_RULES.linesMax + 2)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .meta({ id: 'ApplyBundleRequest' });
export type ApplyBundleRequest = z.infer<typeof ApplyBundleRequest>;

/** The parts of the visit a bundle writes, as they are after it was applied or undone. */
export const VisitPlan = z
  .object({
    applicationId: z.uuid(),
    /** The visit's version and time now. */
    version: z.int().min(1),
    updatedAt: Stamp,
    plan: VisitSection,
    diagnoses: z.array(Diagnosis),
    /** The draft the lines are in, with its check; null when there is none. */
    prescription: Prescription.nullable(),
    /** What the visit's follow-up is now (`plannedFollowUp` there). */
    followUp: VisitPlannedFollowUp.nullable(),
  })
  .meta({ id: 'VisitPlan' });
export type VisitPlan = z.infer<typeof VisitPlan>;

export const BundleApplicationParams = z
  .object({ id: z.uuid(), applicationId: z.uuid() })
  .meta({ id: 'BundleApplicationParams' });

// ---- Routes ----

export const clinicalBundles = defineContract({
  operationId: 'clinicalBundles',
  method: 'GET',
  path: '/clinical/bundles',
  summary: '«باقاتي», or those the clinic’s other doctors share',
  request: { query: BundlesQuery },
  responses: { 200: PlanBundles, 429: ErrorEnvelope },
});

export const clinicalBundleAdd = defineContract({
  operationId: 'clinicalBundleAdd',
  method: 'POST',
  path: '/clinical/bundles',
  summary: 'Keep a bundle, from scratch or from one’s own visit',
  // 409 `limit_reached`, `name_taken` with `existingName` (among one's own), `command_id_taken`; 400
  // `validation_failed` (`empty_bundle`, `too_many_lines`, `unknown_drug`, `not_countable`,
  // `unknown_diagnosis`, `not_lateral`); 404 for a visit the member may not read, 403 another's.
  request: { body: AddBundleRequest },
  responses: { 200: PlanBundle, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalBundleChange = defineContract({
  operationId: 'clinicalBundleChange',
  method: 'PUT',
  path: '/clinical/bundles/:id',
  summary: 'Change one’s bundle: its name, its parts and whether it is shared',
  // 409 `stale`, `name_taken`; 403 `forbidden`: another doctor's; 400 as for a new one.
  request: { params: BundleParams, body: ChangeBundleRequest },
  responses: { 200: PlanBundle, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalBundleRemove = defineContract({
  operationId: 'clinicalBundleRemove',
  method: 'DELETE',
  path: '/clinical/bundles/:id',
  summary: 'Delete one’s bundle; copies of it and what it was applied to stay',
  // 409 `stale`; 403 `forbidden`: another doctor's.
  request: { params: BundleParams, query: ExpectVersionQuery },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalBundleCopy = defineContract({
  operationId: 'clinicalBundleCopy',
  method: 'POST',
  path: '/clinical/bundles/:id/copy',
  summary: 'Copy a bundle to one’s own, not shared; a name already used gains a number',
  // 409 `limit_reached`, `command_id_taken`.
  request: { params: BundleParams, body: CopyBundleRequest },
  responses: { 200: PlanBundle, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalBundlePreview = defineContract({
  operationId: 'clinicalBundlePreview',
  method: 'POST',
  path: '/clinical/visits/:id/bundle-preview',
  summary:
    'What a bundle would add to one’s own draft visit (writes one `clinical.visit_viewed` audit row)',
  // 409 `visit_signed`; 403 `forbidden`: another doctor's visit; 404 for a bundle not shared.
  request: { params: VisitParams, body: BundlePreviewRequest },
  responses: { 200: BundlePreview, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalBundleApply = defineContract({
  operationId: 'clinicalBundleApply',
  method: 'POST',
  path: '/clinical/visits/:id/bundles',
  summary: 'Add the ticked parts of a bundle to one’s own draft visit, all of them or none',
  // 409 `stale` (the visit), `bundle_changed`, `visit_signed`, `diagnosis_limit`,
  // `command_id_taken`; 400 `validation_failed` (`section_too_long`, `too_many_lines`).
  request: { params: VisitParams, body: ApplyBundleRequest },
  responses: { 200: VisitPlan, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalBundleUndo = defineContract({
  operationId: 'clinicalBundleUndo',
  method: 'DELETE',
  path: '/clinical/visits/:id/bundles/:applicationId',
  summary: 'Take out all a bundle added; asked again, it answers the visit as it is',
  // 409 `changed_since`: something it added was changed or removed, `visit_signed`.
  request: { params: BundleApplicationParams },
  responses: { 200: VisitPlan, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
