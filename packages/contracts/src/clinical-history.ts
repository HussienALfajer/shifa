// «التاريخ المرضي» (spec A-07 criteria 14, 49–51; slice A-07-05; the screen contract's rows).
// Reading needs `clinical.notes.view`; writing `clinical.intake.write` as well (the doctor and the
// assistant), confirming what the patient said `clinical.notes.write` (the doctor).
// * Items are changed with their history kept, and ended with a reason; never deleted.
// * «لا حساسية معروفة» stands only while no allergy is active: recording one ends it.
// * A merged chart's id leads to the kept chart's history; it takes no write.
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import { AllergySeverity, HistoryItem, HistoryType } from './clinical-history-shapes.ts';
import { ClinicalAction } from './clinical-shapes.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const HISTORY_RULES = {
  /** An agent, a disease as text, a medicine's or an operation's name. */
  nameMax: 200,
  detailMax: 200,
  /** A family or social note. */
  noteMax: 500,
  yearMin: 1900,
  reasonMax: 200,
  /** Items on a chart, ended ones too. */
  itemsMax: 300,
} as const;

const typed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !t.includes('\u0000'));
const Year = z.int().min(HISTORY_RULES.yearMin).max(2200);

/** Every field an item may have; its type decides which (`historyFieldProblems`). */
const FIELDS = {
  agent: typed(HISTORY_RULES.nameMax),
  reaction: typed(HISTORY_RULES.detailMax),
  severity: AllergySeverity,
  code: z.string().regex(/^[A-Z][0-9]{2}(\.[0-9])?$/),
  listVersion: z.string().min(1).max(20),
  text: typed(HISTORY_RULES.noteMax),
  sinceYear: Year,
  name: typed(HISTORY_RULES.nameMax),
  dose: typed(HISTORY_RULES.detailMax),
  anticoagulant: z.boolean(),
  year: Year,
  expectedDate: RealDate,
} as const;
export type HistoryField = keyof typeof FIELDS;
export const HISTORY_FIELDS = Object.keys(FIELDS) as HistoryField[];

/** What each type has: the fields it needs and those it may have. */
const OF_TYPE: Readonly<
  Record<HistoryType, { needs: readonly HistoryField[]; may: readonly HistoryField[] }>
> = {
  allergy: { needs: ['agent'], may: ['reaction', 'severity'] },
  chronic: { needs: [], may: ['code', 'listVersion', 'text', 'sinceYear'] },
  medication: { needs: ['name'], may: ['dose', 'anticoagulant'] },
  surgery: { needs: ['name'], may: ['year'] },
  family: { needs: ['text'], may: [] },
  social: { needs: ['text'], may: [] },
  pregnancy: { needs: ['expectedDate'], may: [] },
  blood_group: { needs: ['text'], may: [] },
};

/**
 * The fields wrong for `type`: one it needs and lacks, or one it does not have. A chronic disease
 * is a code with its list version, or text of at most `nameMax` characters.
 */
export function historyFieldProblems(
  type: HistoryType,
  item: Readonly<Partial<Record<HistoryField, unknown>>>,
): HistoryField[] {
  const has = (field: HistoryField) => item[field] !== undefined && item[field] !== null;
  const { needs, may } = OF_TYPE[type];
  const wrong = HISTORY_FIELDS.filter((f) =>
    needs.includes(f) ? !has(f) : has(f) && !may.includes(f),
  );
  if (type !== 'chronic') return wrong;
  const text = item.text;
  const byText = typeof text === 'string' && text.length <= HISTORY_RULES.nameMax;
  const listed = has('code') && has('listVersion') && !has('text');
  const free = byText && !has('code') && !has('listVersion');
  return listed || free ? wrong : [...wrong, has('text') ? 'text' : 'code'];
}

/** The chart's id, or the item's (in a path as `id`, so a support session's audit names it). */
export const ClinicalChartParams = z.object({ id: z.uuid() }).meta({ id: 'ClinicalChartParams' });
export const HistoryItemParams = z.object({ id: z.uuid() }).meta({ id: 'HistoryItemParams' });

const optional = {
  agent: FIELDS.agent.optional(),
  reaction: FIELDS.reaction.optional(),
  severity: FIELDS.severity.optional(),
  code: FIELDS.code.optional(),
  listVersion: FIELDS.listVersion.optional(),
  text: FIELDS.text.optional(),
  sinceYear: FIELDS.sinceYear.optional(),
  name: FIELDS.name.optional(),
  dose: FIELDS.dose.optional(),
  anticoagulant: FIELDS.anticoagulant.optional(),
  year: FIELDS.year.optional(),
  expectedDate: FIELDS.expectedDate.optional(),
};

/** `type` and its fields (400 `history_field` on one missing or not of the type). */
export const AddHistoryItemRequest = z
  .strictObject({ type: HistoryType, ...optional, flagged: z.boolean().default(false) })
  .superRefine((body, ctx) => {
    for (const field of historyFieldProblems(body.type, body)) {
      ctx.addIssue({ code: 'custom', path: [field], params: { reason: 'history_field' } });
    }
  })
  .meta({ id: 'AddHistoryItemRequest' });
export type AddHistoryItemRequest = z.infer<typeof AddHistoryItemRequest>;

/** Only what changes; null takes an optional field off. The type stays. */
export const ChangeHistoryItemRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    agent: FIELDS.agent.optional(),
    reaction: FIELDS.reaction.nullable().optional(),
    severity: FIELDS.severity.nullable().optional(),
    code: FIELDS.code.nullable().optional(),
    listVersion: FIELDS.listVersion.nullable().optional(),
    text: FIELDS.text.nullable().optional(),
    sinceYear: FIELDS.sinceYear.nullable().optional(),
    name: FIELDS.name.optional(),
    dose: FIELDS.dose.nullable().optional(),
    anticoagulant: FIELDS.anticoagulant.optional(),
    year: FIELDS.year.nullable().optional(),
    expectedDate: FIELDS.expectedDate.optional(),
    flagged: z.boolean().optional(),
  })
  .meta({ id: 'ChangeHistoryItemRequest' });
export type ChangeHistoryItemRequest = z.infer<typeof ChangeHistoryItemRequest>;

export const EndHistoryItemRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    /** Today or before. */
    on: RealDate,
    reason: z
      .string()
      .trim()
      .max(HISTORY_RULES.reasonMax)
      .refine((r) => r !== '' && !r.includes('\u0000'), { params: { reason: 'missing_reason' } }),
  })
  .meta({ id: 'EndHistoryItemRequest' });
export type EndHistoryItemRequest = z.infer<typeof EndHistoryItemRequest>;

export const ConfirmHistoryItemRequest = z
  .strictObject({ expectVersion: z.int().min(1) })
  .meta({ id: 'ConfirmHistoryItemRequest' });

/** «لا حساسية معروفة», since the day it was recorded. */
export const NoKnownAllergy = z
  .object({ since: CalendarDate, byName: z.string().nullable() })
  .meta({ id: 'NoKnownAllergy' });
export type NoKnownAllergy = z.infer<typeof NoKnownAllergy>;

/** «راجعتُه اليوم»: the last review of the whole history. */
export const HistoryReviewed = z
  .object({ on: CalendarDate, byName: z.string().nullable() })
  .meta({ id: 'HistoryReviewed' });
export type HistoryReviewed = z.infer<typeof HistoryReviewed>;

/**
 * «ذكر المريض: لا يوجد» or «لا يعرف» (A-11b-04), from the app, for the questions without items of
 * his; it is no record of the clinic's: a doctor states «لا حساسية معروفة» themselves.
 */
export const PatientWord = z.enum(['none', 'unknown']).meta({ id: 'PatientWord' });
export const PatientSays = z
  .object({
    allergies: PatientWord.nullable(),
    chronic: PatientWord.nullable(),
    medicines: PatientWord.nullable(),
    at: Stamp,
  })
  .meta({ id: 'PatientSays' });
export type PatientSays = z.infer<typeof PatientSays>;

export const PatientHistory = z
  .object({
    /** The chart read: the kept one when a merged chart's id was asked. */
    patientId: z.uuid(),
    /** Stated or confirmed by the clinic; never the patient's word alone. */
    noKnownAllergy: NoKnownAllergy.nullable(),
    patientSays: PatientSays.nullable(),
    /** Active items first, then the ended ones; newest first in each. */
    items: z.array(HistoryItem),
    reviewed: HistoryReviewed.nullable(),
    /** `edit_history` (add, state «لا حساسية معروفة»), `mark_reviewed`. */
    allowed: z.array(ClinicalAction),
  })
  .meta({ id: 'PatientHistory' });
export type PatientHistory = z.infer<typeof PatientHistory>;

export const NoKnownAllergyResult = z
  .object({ noKnownAllergy: NoKnownAllergy })
  .meta({ id: 'NoKnownAllergyResult' });
export type NoKnownAllergyResult = z.infer<typeof NoKnownAllergyResult>;

export const HistoryReviewResult = z
  .object({ reviewed: HistoryReviewed })
  .meta({ id: 'HistoryReviewResult' });
export type HistoryReviewResult = z.infer<typeof HistoryReviewResult>;

/** The item as it was before a change; `at` and `byName`: who had saved it so. */
export const HistoryRevision = HistoryItem.pick({
  agent: true,
  reaction: true,
  severity: true,
  disease: true,
  sinceYear: true,
  name: true,
  dose: true,
  anticoagulant: true,
  year: true,
  text: true,
  expectedDate: true,
  flagged: true,
})
  .extend({ at: Stamp, byName: z.string().nullable() })
  .meta({ id: 'HistoryRevision' });
export type HistoryRevision = z.infer<typeof HistoryRevision>;

/** Newest first; the item as it is now is the first. */
export const HistoryRevisions = z
  .object({ revisions: z.array(HistoryRevision) })
  .meta({ id: 'HistoryRevisions' });
export type HistoryRevisions = z.infer<typeof HistoryRevisions>;

export const clinicalHistory = defineContract({
  operationId: 'clinicalHistory',
  method: 'GET',
  path: '/clinical/patients/:id/history',
  summary: 'A chart’s history (writes one `clinical.chart_viewed` audit row)',
  // 404 `not_found`: no chart, or one outside «مرضاي فقط».
  request: { params: ClinicalChartParams },
  responses: { 200: PatientHistory, 404: ErrorEnvelope },
});

export const clinicalHistoryAdd = defineContract({
  operationId: 'clinicalHistoryAdd',
  method: 'POST',
  path: '/clinical/patients/:id/history',
  summary: 'Add an item to a chart’s history',
  // An allergy ends «لا حساسية معروفة» the same day. 409 `duplicate_agent` (an active allergy to
  // the same agent), `patient_archived`, `patient_merged`; 400 `validation_failed`
  // (`history_field`, `expected_date_past`, `future_year`, `unknown_diagnosis`, `history_full`);
  // 403 `forbidden` without `clinical.notes.view`.
  request: { params: ClinicalChartParams, body: AddHistoryItemRequest },
  responses: { 200: HistoryItem, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalNoKnownAllergy = defineContract({
  operationId: 'clinicalNoKnownAllergy',
  method: 'PUT',
  path: '/clinical/patients/:id/history/no-known-allergy',
  summary: 'State «لا حساسية معروفة»; one already stated stays',
  // 409 `allergies_recorded` (an active allergy), `patient_archived`, `patient_merged`.
  request: { params: ClinicalChartParams },
  responses: { 200: NoKnownAllergyResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalHistoryReviewed = defineContract({
  operationId: 'clinicalHistoryReviewed',
  method: 'POST',
  path: '/clinical/patients/:id/history/reviewed',
  summary: 'Stamp the whole history as reviewed today («راجعتُه اليوم»)',
  // 409 `patient_archived`, `patient_merged`.
  request: { params: ClinicalChartParams },
  responses: { 200: HistoryReviewResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalHistoryChange = defineContract({
  operationId: 'clinicalHistoryChange',
  method: 'PATCH',
  path: '/clinical/history/:id',
  summary: 'Change an active item’s fields or its flag; what it was is kept',
  // 409 `stale` with who saved and when (also once ended), `duplicate_agent`, `patient_archived`;
  // 400 as for an addition.
  request: { params: HistoryItemParams, body: ChangeHistoryItemRequest },
  responses: { 200: HistoryItem, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalHistoryRevisions = defineContract({
  operationId: 'clinicalHistoryRevisions',
  method: 'GET',
  path: '/clinical/history/:id/revisions',
  summary: 'What an item was before each change (writes one `clinical.chart_viewed` audit row)',
  request: { params: HistoryItemParams },
  responses: { 200: HistoryRevisions, 404: ErrorEnvelope },
});

export const clinicalHistoryEnd = defineContract({
  operationId: 'clinicalHistoryEnd',
  method: 'POST',
  path: '/clinical/history/:id/end',
  summary: '«لم يعد قائماً»: end an item on a date with a reason; never deleted',
  // 409 `stale` (also once ended), `patient_archived`; 400 `validation_failed` (`missing_reason`,
  // `future_date`).
  request: { params: HistoryItemParams, body: EndHistoryItemRequest },
  responses: { 200: HistoryItem, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalHistoryConfirm = defineContract({
  operationId: 'clinicalHistoryConfirm',
  method: 'POST',
  path: '/clinical/history/:id/confirm',
  summary: '«أكّده»: a doctor confirms what the patient said; its source becomes the clinic',
  // 409 `not_self_reported` (also once confirmed), `stale`, `patient_archived`.
  request: { params: HistoryItemParams, body: ConfirmHistoryItemRequest },
  responses: { 200: HistoryItem, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
