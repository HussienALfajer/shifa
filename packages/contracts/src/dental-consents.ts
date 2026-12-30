// Consents to treatment in the clinic (spec B-02c criteria 5–16; slice B-02-09; the B-02 screen
// contract's «Consents» rows).
// * Every write carries a `commandId`: sent again, it answers the consent as it is now. One that
//   changes a consent carries `expectVersion` too; another version, or a state that does not take it,
//   answers 409 `stale`: read it again.
// * A consent never stops a treatment. What a visit is asked at «تم اليوم» is `needs_consent_answer`
//   of the tooth commands (clinical-teeth.ts).
// The patient's page is dental-consent-page.ts, the clinic's texts are dental-consent-texts.ts.
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import { PageData } from './clinical-documents.ts';
import { ClinicalChartParams } from './clinical-history.ts';
import { MouthArea, ToothNumber } from './clinical-teeth-shapes.ts';
import { defineContract } from './define.ts';
import {
  CONSENT_RULES,
  Consent,
  ConsentWord,
  plainText,
  SignerRelation,
  WhyNotPatient,
} from './dental-consent-shapes.ts';
import { PlanSignature } from './dental-plans.ts';
import { ConsentKind } from './dental-service-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { PageImages } from './page-images.ts';
import { CalendarDate } from './patient-input.ts';

export * from './dental-consent-shapes.ts';

const { itemsMax, lineMax, nameMax, reasonMax } = CONSENT_RULES;
const distinct = (all: readonly unknown[]) => new Set(all).size === all.length;
const some = (max: number) => plainText(max).min(1).nullable();
const ids = z.array(z.uuid()).max(itemsMax).refine(distinct);
const write = { commandId: z.uuid(), expectVersion: z.int().min(1) };

export const ConsentParams = z.object({ id: z.uuid() }).meta({ id: 'ConsentParams' });

/** A treatment that is not done yet and needs a consent. */
export const ConsentNeed = z
  .object({
    /** One of the two is there: a treatment of a plan, or planned records no plan holds. */
    planItemId: z.uuid().nullable(),
    recordIds: z.array(z.uuid()),
    planName: z.string().nullable(),
    name: z.string(),
    teeth: z.array(ToothNumber),
    area: MouthArea.nullable(),
    kind: ConsentKind,
    word: ConsentWord,
    on: CalendarDate.nullable(),
    /** The consent the word speaks of; null with `none`. */
    consentId: z.uuid().nullable(),
  })
  .meta({ id: 'ConsentNeed' });
export type ConsentNeed = z.infer<typeof ConsentNeed>;
export const PatientConsents = z
  .object({
    needs: z.array(ConsentNeed),
    /** Newest first. */
    consents: z.array(Consent),
    /** The kinds a new consent has a text for here, the clinic's own or Shifa's. */
    kinds: z.array(ConsentKind),
    /** Whether the member may start one here. */
    mayStart: z.boolean(),
    /** Whether they may write a text of the clinic's own. */
    mayWriteTexts: z.boolean(),
  })
  .meta({ id: 'PatientConsents' });
export type PatientConsents = z.infer<typeof PatientConsents>;

export const StartConsentRequest = z
  .strictObject({
    commandId: z.uuid(),
    planItemIds: ids,
    /** Of planned records no plan holds, and of work of no plan that is done. */
    recordIds: ids,
    kind: ConsentKind,
    line: some(lineMax),
    /** On the clinic's own paper form, whose text is not here (`no_text` offers it). */
    ownPaper: z.boolean().default(false),
  })
  .refine((b) => b.planItemIds.length + b.recordIds.length > 0, { path: ['planItemIds'] })
  .meta({ id: 'StartConsentRequest' });
export type StartConsentRequest = z.infer<typeof StartConsentRequest>;
export const ConsentWriteRequest = z.strictObject(write).meta({ id: 'ConsentWriteRequest' });
export type ConsentWriteRequest = z.infer<typeof ConsentWriteRequest>;

/** The page to be signed by hand; the numbered one is printed as every issued document is. */
export const ConsentPrint = z
  .object({
    page: PageData,
    /** Null while the files cannot be read. */
    images: PageImages.nullable(),
  })
  .meta({ id: 'ConsentPrint' });
export type ConsentPrint = z.infer<typeof ConsentPrint>;

export const ConsentSignerInput = z
  .strictObject({
    name: plainText(nameMax).min(2),
    /** Null: the patient. */
    relation: SignerRelation.nullable(),
    whyNotPatient: WhyNotPatient.nullable(),
  })
  .meta({ id: 'ConsentSignerInput' });
export type ConsentSignerInput = z.infer<typeof ConsentSignerInput>;
export const ConsentOnPaperRequest = z
  .strictObject({
    ...write,
    /** The photo, an attachment of the same chart. */
    attachmentId: z.uuid(),
    signedOn: RealDate,
    /** As the paper says; null: not typed, the photo shows it. */
    signer: ConsentSignerInput.nullable(),
  })
  .meta({ id: 'ConsentOnPaperRequest' });
export type ConsentOnPaperRequest = z.infer<typeof ConsentOnPaperRequest>;

export const RefuseConsentRequest = z
  .strictObject({
    ...write,
    on: RealDate,
    reason: some(reasonMax),
    /** «يوقّع المريض على رفضه أيضًا»; both or neither. */
    signature: PlanSignature.nullable(),
    signer: ConsentSignerInput.nullable(),
  })
  .refine((b) => (b.signature === null) === (b.signer === null), { path: ['signer'] })
  .meta({ id: 'RefuseConsentRequest' });
export type RefuseConsentRequest = z.infer<typeof RefuseConsentRequest>;
export const WithdrawConsentRequest = z
  .strictObject({ ...write, on: RealDate, reason: some(reasonMax) })
  .meta({ id: 'WithdrawConsentRequest' });
export type WithdrawConsentRequest = z.infer<typeof WithdrawConsentRequest>;
export const CancelConsentRequest = z
  .strictObject({
    ...write,
    reason: plainText(reasonMax).refine((v) => v.length > 0, {
      params: { reason: 'reason_needed' },
    }),
  })
  .meta({ id: 'CancelConsentRequest' });
export type CancelConsentRequest = z.infer<typeof CancelConsentRequest>;

// ---- Routes ----

const written = {
  200: Consent,
  403: ErrorEnvelope,
  404: ErrorEnvelope,
  409: ErrorEnvelope,
} as const;

export const patientConsents = defineContract({
  operationId: 'patientConsents',
  method: 'GET',
  path: '/clinical/patients/:id/consents',
  summary: 'The treatments of a chart that need a consent, and its consents',
  request: { params: ClinicalChartParams },
  responses: { 200: PatientConsents, 404: ErrorEnvelope },
});
export const consentStart = defineContract({
  operationId: 'consentStart',
  method: 'POST',
  path: '/clinical/patients/:id/consents',
  summary: 'Start a consent: its text, treatments and teeth are frozen now',
  // 409 `no_text` with `consentOffers`, `record_changed` with `itemIds` or `recordIds` (not on this
  // chart), `patient_archived`, `command_id_taken`; 400 `one_kind`; 403 `feature_unavailable`.
  request: { params: ClinicalChartParams, body: StartConsentRequest },
  responses: written,
});
export const consentGet = defineContract({
  operationId: 'consentGet',
  method: 'GET',
  path: '/clinical/consents/:id',
  summary: 'One consent (audited)',
  request: { params: ConsentParams },
  responses: { 200: Consent, 404: ErrorEnvelope },
});
export const consentHandOver = defineContract({
  operationId: 'consentHandOver',
  method: 'POST',
  path: '/clinical/consents/:id/hand-over',
  summary: 'Hand the device to the patient: the whole session answers `with_patient` from now on',
  // Every route then answers 423 `with_patient` but `GET /auth/session`, `POST /auth/sign-out` and
  // the routes of `/consent-page`; the session's live connections are cut. The same command again
  // locks nothing. 409 `stale`, `patient_archived`; 403 in a support session.
  request: { params: ConsentParams, body: ConsentWriteRequest },
  responses: { 204: null, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
export const consentPrint = defineContract({
  operationId: 'consentPrint',
  method: 'POST',
  path: '/clinical/consents/:id/print',
  summary: 'The page with empty lines, to be signed by hand (audited)',
  // Of one that waits for its signature; 409 `stale` of any other.
  request: { params: ConsentParams },
  responses: {
    200: ConsentPrint,
    403: ErrorEnvelope,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
  },
});
export const consentOnPaper = defineContract({
  operationId: 'consentOnPaper',
  method: 'POST',
  path: '/clinical/consents/:id/paper',
  summary: '«موقّعة على الورق»: the photo of the signed paper and the day; it gets its number',
  // 400 `future_date`, `photo_missing`; 409 `stale`.
  request: { params: ConsentParams, body: ConsentOnPaperRequest },
  responses: { ...written, 429: ErrorEnvelope },
});
export const consentRefuse = defineContract({
  operationId: 'consentRefuse',
  method: 'POST',
  path: '/clinical/consents/:id/refuse',
  summary: '«رفض المريض», signed or not',
  // 400 `future_date`, `empty_signature`, `guardian_needed`; 409 `stale`; 503 `storage_unavailable`.
  request: { params: ConsentParams, body: RefuseConsentRequest },
  responses: { ...written, 429: ErrorEnvelope, 503: ErrorEnvelope },
});
export const consentWithdraw = defineContract({
  operationId: 'consentWithdraw',
  method: 'POST',
  path: '/clinical/consents/:id/withdraw',
  summary: 'The patient takes a signed consent back; the document stays, marked',
  // 400 `future_date`, `range` (before it was signed); 409 `stale`.
  request: { params: ConsentParams, body: WithdrawConsentRequest },
  responses: written,
});
export const consentCancel = defineContract({
  operationId: 'consentCancel',
  method: 'POST',
  path: '/clinical/consents/:id/cancel',
  summary: 'A consent made by mistake, by its own dentist: it covers nothing',
  // 400 `reason_needed`; 409 `stale`; 403 of another dentist's.
  request: { params: ConsentParams, body: CancelConsentRequest },
  responses: written,
});
