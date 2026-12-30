// Issuing a prescription, and issued documents (spec A-08 criteria 9–12, 14, 21, 24, 30, 35–39, 42,
// 49, 50; OD-260, OD-262, OD-263; slice A-08-03; the screen contract's «إصدار الوصفة» and «المستندات»
// rows).
// * Issuing is the doctor's own act, apart from signing the visit: it takes a number and freezes
//   all the paper prints. `Frozen` is read by the print templates alone, never again from today's
//   chart, settings or profile.
// * An issued document never changes. Its doctor cancels it, also after the visit is signed, with
//   or without a replacement, and nobody once that doctor left the clinic.
// Printing and the stored PDF are clinical-prints.ts (A-08-04).
import { z } from 'zod';
import {
  DocumentCancelReason,
  DocumentHead,
  DocumentKind,
  DocumentNumber,
  PRESCRIPTION_RULES,
  RxLineContent,
  rxText,
  SafetySummary,
} from './clinical-prescription-shapes.ts';
import { PrescriptionParams } from './clinical-prescriptions.ts';
import { IssuedDocument, Release, releaseOffer } from './clinical-release-shapes.ts';
import { FrozenField, ReportContent } from './clinical-report-shapes.ts';
import { ClinicalAge } from './clinical-shapes.ts';
import { defineContract } from './define.ts';
import { ConsentPaper } from './dental-consent-shapes.ts';
import { PlanPaper } from './dental-plan-paper.ts';
import { ErrorEnvelope } from './errors.ts';
import { MouthCopy } from './mouth-copy.ts';
import { DoctorTitle, LicenceKind, SigningChoice } from './my-print-profile.ts';
import { PageImages } from './page-images.ts';
import { Sex } from './patient-card.ts';
import { CalendarDate } from './patient-input.ts';
import { PrintLayout, PrintLogo } from './print-settings-shapes.ts';

const Stamp = z.iso.datetime();

/** The letterhead: the branch's words, or the clinic's where it has none. */
export const FrozenClinic = z
  .object({
    name: z.string(),
    secondLine: z.string().nullable(),
    footer: z.string().nullable(),
    /** Null when the clinic does not print it. */
    address: z.string().nullable(),
    phones: z.array(z.string()),
    logo: PrintLogo.nullable(),
  })
  .meta({ id: 'FrozenClinic' });
export const FrozenLicence = z
  .object({ kind: LicenceKind, number: z.string() })
  .meta({ id: 'FrozenLicence' });
export const FrozenDoctor = z
  .object({
    title: DoctorTitle,
    name: z.string(),
    /** Null until the doctor filled «طباعتي». */
    specialty: z.string().nullable(),
    licence: FrozenLicence.nullable(),
  })
  .meta({ id: 'FrozenDoctor' });
export const FrozenPatient = z
  .object({
    name: z.string(),
    age: ClinicalAge,
    sex: Sex,
    /** Printed where the layout says so. */
    fileNumber: z.int().min(1),
  })
  .meta({ id: 'FrozenPatient' });
/** The lines in the doctor's order, and the advice under them. */
export const PrescriptionContent = z
  .object({ lines: z.array(RxLineContent), advice: z.string().nullable() })
  .meta({ id: 'PrescriptionContent' });
export const DocumentTemplate = z
  .object({ url: z.string(), version: z.int().min(1) })
  .meta({ id: 'DocumentTemplate' });

const frozen = {
  kind: DocumentKind,
  clinic: FrozenClinic,
  doctor: FrozenDoctor,
  patient: FrozenPatient,
  /** Of a prescription; empty for the other kinds. */
  content: PrescriptionContent,
  /** Of a report; null for a prescription, and for one issued before there were reports. */
  report: ReportContent.nullable().default(null),
  /** Of a `dental_chart` (B-01-06); null for every other kind. */
  mouth: MouthCopy.nullable().default(null),
  /** Of a `dental_offer` (B-02-02); null for every other kind. */
  offer: PlanPaper.nullable().default(null),
  /** Of a `dental_consent` (B-02-09); null for every other kind. */
  consent: ConsentPaper.nullable().default(null),
  /** Of a prescription, printed only when the doctor ticked it; a report's is in its answers. */
  diagnosis: z.string().nullable(),
  /** Reports only. */
  customFields: z.array(FrozenField),
  signing: SigningChoice,
  /** With `image`: whether a stamp is printed beside the signature. */
  stamped: z.boolean(),
  /** The clinic's date of the issue. */
  issuedOn: CalendarDate,
  layout: PrintLayout,
  /** 0: the default layout, before the clinic saved one. */
  layoutVersion: z.int().min(0),
  template: DocumentTemplate,
};
/** All a document prints, as it was when it was issued. */
export const Frozen = z.object(frozen).meta({ id: 'FrozenDocument' });
export type Frozen = z.infer<typeof Frozen>;

/** `over`: an offer nobody can accept any more (B-02-02). `withdrawn`: «سُحبت الموافقة» (B-02-09). */
export const DocumentMarkKind = z
  .enum(['copy', 'cancelled', 'over', 'withdrawn'])
  .meta({ id: 'DocumentMarkKind' });
/** `printedAt` of a copy, an offer that is over or a consent taken back, `cancelledAt` of a cancelled one; else null. */
export const DocumentMark = z
  .object({
    kind: DocumentMarkKind,
    printedAt: Stamp.nullable(),
    cancelledAt: Stamp.nullable(),
    /** The day the patient took the consent back; null of every other mark. */
    withdrawnOn: CalendarDate.nullable(),
  })
  .meta({ id: 'DocumentMark' });

export const PageData = z
  .object({
    ...frozen,
    /** Null on a preview. */
    number: DocumentNumber.nullable(),
    /** «بديل عن رقم …». */
    replacesNumber: DocumentNumber.nullable(),
    /** Null on an original and a preview. */
    mark: DocumentMark.nullable(),
    /** The branch's, for the times a mark prints. */
    timeZone: z.string(),
  })
  .meta({ id: 'PageData' });
export type PageData = z.infer<typeof PageData>;

export const PreviewPrescriptionRequest = z
  .strictObject({ signing: SigningChoice, diagnosis: z.boolean() })
  .meta({ id: 'PreviewPrescriptionRequest' });
export const SigningOffer = z
  .object({
    /** The doctor's own default from «طباعتي». */
    default: SigningChoice,
    /** False: no signature uploaded, so the picture cannot be chosen. */
    imageAvailable: z.boolean(),
  })
  .meta({ id: 'SigningOffer' });
export const PrescriptionPreview = z
  .object({
    page: PageData,
    /** Null while the files cannot be read: the page is shown without its pictures. */
    images: PageImages.nullable(),
    signing: SigningOffer,
    /** The visit's diagnoses as they would be printed. */
    diagnoses: z.array(z.string()),
    safety: SafetySummary,
    /** Lines without a dose, a frequency or a duration. */
    incomplete: z.array(z.uuid()),
    ...releaseOffer,
  })
  .meta({ id: 'PrescriptionPreview' });
export type PrescriptionPreview = z.infer<typeof PrescriptionPreview>;

export const IssuePrescriptionRequest = z
  .strictObject({
    commandId: z.uuid(),
    expectVersion: z.int().min(1),
    signing: SigningChoice,
    diagnosis: z.boolean(),
    /** Lines to add to «الأدوية الحالية», each once. */
    medicationLineIds: z
      .array(z.uuid())
      .max(PRESCRIPTION_RULES.linesMax)
      .refine((ids) => new Set(ids).size === ids.length),
    /** «يظهر في تطبيق المريض» (A-11b-03), for `clinical.release`; absent: as `appDefault`. */
    showInApp: z.boolean().optional(),
  })
  .meta({ id: 'IssuePrescriptionRequest' });
export type IssuePrescriptionRequest = z.infer<typeof IssuePrescriptionRequest>;

export const DocumentParams = z.object({ id: z.uuid() }).meta({ id: 'DocumentParams' });

export const CancelDocumentRequest = z
  .strictObject({
    commandId: z.uuid(),
    reasonKey: DocumentCancelReason,
    note: rxText(PRESCRIPTION_RULES.cancelNoteMax).nullable(),
    /** End the active current medications this document added. */
    endMedications: z.boolean(),
    /** «إلغاء وإصدار بديل»: a new draft with its lines, or its report's fields, naming it. */
    replace: z.boolean(),
  })
  .refine((b) => b.reasonKey !== 'other' || b.note !== null, {
    path: ['note'],
    params: { reason: 'missing_note' },
  })
  .refine((b) => !b.replace || b.reasonKey !== 'wrong_patient', {
    path: ['replace'],
    params: { reason: 'replace_not_allowed' },
  })
  .meta({ id: 'CancelDocumentRequest' });
export type CancelDocumentRequest = z.infer<typeof CancelDocumentRequest>;

/** `draftId`: the replacement's draft, a prescription or a report as the document's kind is. */
export const CancelledDocument = z
  .object({ document: DocumentHead, draftId: z.uuid().nullable() })
  .meta({ id: 'CancelledDocument' });
export type CancelledDocument = z.infer<typeof CancelledDocument>;

/** `copy`: printed with a mark, «نسخة» or «ملغاة». `byName` null: no longer a member. */
export const DocumentPrint = z
  .object({ at: Stamp, byName: z.string().nullable(), copy: z.boolean() })
  .meta({ id: 'DocumentPrint' });
export const DocumentView = z
  .object({
    document: DocumentHead,
    /** What the patient sees of it: a paper written outside a visit is shown and hidden from here. */
    release: Release,
    page: PageData,
    /**
     * Null while the files cannot be read. A support session is sent no signature and no stamp.
     */
    images: PageImages.nullable(),
    /** The chart it is in now, and the visit it was written in. */
    patientId: z.uuid(),
    visitId: z.uuid().nullable(),
    /** Newest first. */
    prints: z.array(DocumentPrint),
    /** The names of the current medications that would end with it: active, and no other document's. */
    medicationsAdded: z.array(z.string()),
  })
  .meta({ id: 'DocumentView' });
export type DocumentView = z.infer<typeof DocumentView>;

// ---- Routes ----

export const clinicalPrescriptionPreview = defineContract({
  operationId: 'clinicalPrescriptionPreview',
  method: 'POST',
  path: '/clinical/prescriptions/:id/preview',
  summary: 'The page as it would be issued now, without a number; nothing is kept',
  // 409 `document_issued`; 400 `no_signature_image`; 429 `rate_limited`.
  request: { params: PrescriptionParams, body: PreviewPrescriptionRequest },
  responses: {
    200: PrescriptionPreview,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
  },
});

export const clinicalPrescriptionIssue = defineContract({
  operationId: 'clinicalPrescriptionIssue',
  method: 'POST',
  path: '/clinical/prescriptions/:id/issue',
  summary:
    'Issue one’s own draft: a number, frozen content; issued already, it answers its document',
  // 409 `allergy_unacknowledged` with `lineIds` and `lineAllergies` (checked against the chart as it
  // is now), `stale` with `prescription` (also when one of the clinic's own drugs in it was changed
  // since), `patient_archived` (medicines ticked), `visit_signed`; 400 `validation_failed`
  // (`incomplete_line` with `lineIds`; `empty_prescription`, `no_signature_image`, `unknown_line`,
  // `history_full`: the chart takes no more current medications); 403 `forbidden` (`showInApp`
  // without `clinical.release`); 429 `rate_limited`.
  request: { params: PrescriptionParams, body: IssuePrescriptionRequest },
  responses: { 200: IssuedDocument, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const clinicalDocumentGet = defineContract({
  operationId: 'clinicalDocumentGet',
  method: 'GET',
  path: '/clinical/documents/:id',
  summary: 'An issued document (writes one `clinical.document_opened` audit row)',
  request: { params: DocumentParams },
  responses: { 200: DocumentView, 404: ErrorEnvelope, 429: ErrorEnvelope },
});

export const clinicalDocumentCancel = defineContract({
  operationId: 'clinicalDocumentCancel',
  method: 'POST',
  path: '/clinical/documents/:id/cancel',
  summary: 'Cancel one’s own document with a reason, also after the visit is signed',
  // 409 `already_cancelled`, `command_id_taken`; 403 `forbidden` (another doctor's, also of one who
  // left); 400 `missing_note`, `replace_not_allowed` (with `wrong_patient`).
  request: { params: DocumentParams, body: CancelDocumentRequest },
  responses: { 200: CancelledDocument, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
