// «الوصفة» and a doctor's templates (spec A-08 criteria 5–8, 13–16, 38–42, 45; OD-10; slice A-08-03;
// the screen contract's «الوصفة» and «قوالبي وباقاتي» rows).
// * A prescription is a draft of one visit, written by its doctor alone and saved whole, version by
//   version. Every answer carries the allergy check of its lines, done again each time.
// * A drug is named by its id in a body; no path or query says what was searched or prescribed.
// * Issuing it is `clinical-documents.ts`; from then on every route here answers 409
//   `document_issued` with the document's id.
import { z } from 'zod';
import { ClinicalChartParams } from './clinical-history.ts';
import { AlertChip } from './clinical-history-shapes.ts';
import {
  PRESCRIPTION_RULES,
  Prescription,
  PrescriptionLine,
  RxLineContent,
  RxLineInput,
  RxTemplateLineInput,
  rxText,
  SafetyState,
} from './clinical-prescription-shapes.ts';
import { PatientHead } from './clinical-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();

export const PrescriptionParams = z.object({ id: z.uuid() }).meta({ id: 'PrescriptionParams' });
export const PrescriptionLineParams = z
  .object({ id: z.uuid(), lineId: z.uuid() })
  .meta({ id: 'PrescriptionLineParams' });
export const ExpectVersionQuery = z
  .object({ expectVersion: z.coerce.number().int().min(1) })
  .meta({ id: 'ExpectVersionQuery' });

export const AddPrescriptionRequest = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'AddPrescriptionRequest' });

export const LastWeight = z
  .object({ value: z.string(), takenAt: Stamp })
  .meta({ id: 'LastWeight' });
export type LastWeight = z.infer<typeof LastWeight>;

/** The draft with what its page keeps in view (criterion 13). */
export const PrescriptionPage = z
  .object({
    prescription: Prescription,
    /** Every chip of the chart: all allergies and pregnancy among them. */
    alerts: z.array(AlertChip),
    patient: PatientHead,
    /** In kilograms; null when never taken. */
    lastWeight: LastWeight.nullable(),
  })
  .meta({ id: 'PrescriptionPage' });
export type PrescriptionPage = z.infer<typeof PrescriptionPage>;

export const SavePrescriptionRequest = z
  .strictObject({
    commandId: z.uuid(),
    deviceTime: Stamp,
    expectVersion: z.int().min(1),
    /** All of them, in the doctor's order. */
    lines: z
      .array(RxLineInput)
      .refine((l) => l.length <= PRESCRIPTION_RULES.linesMax, {
        params: { reason: 'too_many_lines' },
      })
      .refine((l) => new Set(l.map((x) => x.id)).size === l.length),
    advice: z
      .string()
      .trim()
      .min(1)
      // PostgreSQL text holds no NUL character.
      .refine((t) => !t.includes('\u0000'))
      .refine((t) => t.length <= PRESCRIPTION_RULES.adviceMax, {
        params: { reason: 'advice_too_long' },
      })
      .nullable(),
    /** The template lines were just added from: counts one use of it. */
    usedTemplateId: z.uuid().optional(),
  })
  .meta({ id: 'SavePrescriptionRequest' });
export type SavePrescriptionRequest = z.infer<typeof SavePrescriptionRequest>;

export const SeenAllergy = z
  .strictObject({ historyItemId: z.uuid(), revision: z.int().min(0) })
  .meta({ id: 'SeenAllergy' });
/** The line's `safety` as it was on the screen when the reason was given. */
export const SeenSafety = z
  .strictObject({ state: SafetyState, allergies: z.array(SeenAllergy).max(500) })
  .meta({ id: 'SeenSafety' });
export type SeenSafety = z.infer<typeof SeenSafety>;

export const AcknowledgeAllergyRequest = z
  .strictObject({
    expectVersion: z.int().min(1),
    seen: SeenSafety,
    reason: z
      .string()
      .trim()
      .max(PRESCRIPTION_RULES.reasonMax)
      .refine((t) => !/\p{Cc}/u.test(t))
      .refine((t) => t !== '', { params: { reason: 'reason_required' } }),
  })
  .meta({ id: 'AcknowledgeAllergyRequest' });
export type AcknowledgeAllergyRequest = z.infer<typeof AcknowledgeAllergyRequest>;

/** The line acknowledged, and the draft's version after it. */
export const AcknowledgedLine = z
  .object({ line: PrescriptionLine, version: z.int().min(1), updatedAt: Stamp })
  .meta({ id: 'AcknowledgedLine' });
export type AcknowledgedLine = z.infer<typeof AcknowledgedLine>;

/** «آخر وصفة»: the chart's last issued one, with its drugs as they are today. */
export const LastPrescription = z
  .object({
    documentId: z.uuid(),
    issuedAt: Stamp,
    doctorName: z.string(),
    lines: z.array(RxLineContent),
  })
  .meta({ id: 'LastPrescription' });
export type LastPrescription = z.infer<typeof LastPrescription>;

// ---- «قوالبي» ----

export const MyRxTemplate = z
  .object({
    id: z.uuid(),
    name: z.string(),
    /** `drug.state` marks an archived or withdrawn one. */
    lines: z.array(RxLineContent),
    useCount: z.int().min(0),
    lastUsedAt: Stamp.nullable(),
    version: z.int().min(1),
  })
  .meta({ id: 'MyRxTemplate' });
export type MyRxTemplate = z.infer<typeof MyRxTemplate>;
export const MyRxTemplates = z
  .object({
    /** The most used first, then the last used. */
    items: z.array(MyRxTemplate),
    limit: z.int().min(1),
  })
  .meta({ id: 'MyRxTemplates' });
export type MyRxTemplates = z.infer<typeof MyRxTemplates>;

const templateLines = z
  .array(RxTemplateLineInput)
  .min(1)
  .refine((l) => l.length <= PRESCRIPTION_RULES.linesMax, { params: { reason: 'too_many_lines' } });
const templateName = rxText(PRESCRIPTION_RULES.templateNameMax);

export const AddRxTemplateRequest = z
  .strictObject({ commandId: z.uuid(), name: templateName, lines: templateLines })
  .meta({ id: 'AddRxTemplateRequest' });
export type AddRxTemplateRequest = z.infer<typeof AddRxTemplateRequest>;
export const ChangeRxTemplateRequest = z
  .strictObject({ expectVersion: z.int().min(1), name: templateName, lines: templateLines })
  .meta({ id: 'ChangeRxTemplateRequest' });
export type ChangeRxTemplateRequest = z.infer<typeof ChangeRxTemplateRequest>;
export const RxTemplateParams = z.object({ id: z.uuid() }).meta({ id: 'RxTemplateParams' });

// ---- Routes ----

export const clinicalPrescriptionAdd = defineContract({
  operationId: 'clinicalPrescriptionAdd',
  method: 'POST',
  path: '/clinical/visits/:id/prescriptions',
  summary: 'Begin a prescription of one’s own visit; a repeated command answers the one it began',
  // 409 `visit_signed`, `command_id_taken`; 403 `forbidden` (another doctor's visit).
  request: { params: VisitParams, body: AddPrescriptionRequest },
  responses: { 200: Prescription, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalPrescriptionGet = defineContract({
  operationId: 'clinicalPrescriptionGet',
  method: 'GET',
  path: '/clinical/prescriptions/:id',
  summary: 'A prescription’s draft with the alerts (writes one `clinical.visit_viewed` audit row)',
  // 409 `document_issued` with `documentId`: open the document.
  request: { params: PrescriptionParams },
  responses: { 200: PrescriptionPage, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalPrescriptionSave = defineContract({
  operationId: 'clinicalPrescriptionSave',
  method: 'PUT',
  path: '/clinical/prescriptions/:id',
  summary: 'Save the draft whole over the version it was typed on; checks every line again',
  // 409 `stale` with the server's `prescription`, so no typed line is lost; 409 `document_issued`
  // with `documentId`, `visit_signed`, `command_id_taken`; 400 `validation_failed`
  // (`too_many_lines`, `advice_too_long`, `not_countable`, `unknown_drug`: neither offered to
  // clinics ever nor the clinic's).
  request: { params: PrescriptionParams, body: SavePrescriptionRequest },
  responses: { 200: Prescription, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalPrescriptionDiscard = defineContract({
  operationId: 'clinicalPrescriptionDiscard',
  method: 'DELETE',
  path: '/clinical/prescriptions/:id',
  summary: 'Delete one’s own draft',
  // 409 `stale`, `document_issued`.
  request: { params: PrescriptionParams, query: ExpectVersionQuery },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalAllergyAcknowledge = defineContract({
  operationId: 'clinicalAllergyAcknowledge',
  method: 'PUT',
  path: '/clinical/prescriptions/:id/lines/:lineId/acknowledgement',
  summary: 'Keep a drug that meets a recorded allergy, with the reason; one audit row',
  // 409 `stale` with the draft: another version, or the check does not say what `seen` says any more
  // (an allergy recorded, corrected or ended since); `document_issued`; 400 `reason_required`,
  // `nothing_to_acknowledge` (the line meets no allergy now); 404 for a line that is not there.
  request: { params: PrescriptionLineParams, body: AcknowledgeAllergyRequest },
  responses: { 200: AcknowledgedLine, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalLastPrescription = defineContract({
  operationId: 'clinicalLastPrescription',
  method: 'GET',
  path: '/clinical/patients/:id/last-prescription',
  summary: '«آخر وصفة»: the lines of the chart’s last issued prescription, to copy',
  // 404 `not_found`: none, or as for the chart.
  request: { params: ClinicalChartParams },
  responses: { 200: LastPrescription, 404: ErrorEnvelope },
});

export const meRxTemplates = defineContract({
  operationId: 'meRxTemplates',
  method: 'GET',
  path: '/me/prescription-templates',
  summary: 'The doctor’s own prescription templates in the active clinic',
  responses: { 200: MyRxTemplates },
});

export const meRxTemplateAdd = defineContract({
  operationId: 'meRxTemplateAdd',
  method: 'POST',
  path: '/me/prescription-templates',
  summary: '«احفظها قالبًا»: keep lines under a name; also a copy of one of Shifa’s templates',
  // 409 `limit_reached` (`templatesMax`), `name_taken` with `existingName`, `command_id_taken`; 400
  // as for a prescription's lines.
  request: { body: AddRxTemplateRequest },
  responses: { 200: MyRxTemplate, 409: ErrorEnvelope },
});

export const meRxTemplateChange = defineContract({
  operationId: 'meRxTemplateChange',
  method: 'PUT',
  path: '/me/prescription-templates/:id',
  summary: 'Change one’s template: its name and lines',
  // 409 `stale`, `name_taken`; 404 for another doctor's.
  request: { params: RxTemplateParams, body: ChangeRxTemplateRequest },
  responses: { 200: MyRxTemplate, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const meRxTemplateRemove = defineContract({
  operationId: 'meRxTemplateRemove',
  method: 'DELETE',
  path: '/me/prescription-templates/:id',
  summary: 'Delete one’s template',
  request: { params: RxTemplateParams, query: ExpectVersionQuery },
  responses: { 204: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
