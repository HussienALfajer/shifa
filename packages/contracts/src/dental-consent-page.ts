// The page the patient reads and signs on the clinic's device (spec B-02c criteria 6–8; slice
// B-02-09; the B-02 screen contract's `page*` rows). The right to it is the locked session's own
// cookie: no id and no token is in an address or in an answer. 409 `not_with_patient` in a session
// that is not locked.
import { z } from 'zod';
import { DocumentNumber } from './clinical-prescription-shapes.ts';
import { defineContract } from './define.ts';
import { ConsentTreatment, ConsentWords } from './dental-consent-shapes.ts';
import { ConsentSignerInput } from './dental-consents.ts';
import { PlanSignature } from './dental-plans.ts';
import { ErrorEnvelope } from './errors.ts';
import { PrintImageUrl } from './page-images.ts';

const Stamp = z.iso.datetime();

/** `left`: «لم توقّع»; it can still be signed while `content` is there. */
export const ConsentPageState = z
  .enum(['with_patient', 'signed', 'left'])
  .meta({ id: 'ConsentPageState' });
export const ConsentPageContent = z
  .object({
    /** Prefilled in «اسمك». */
    patientName: z.string(),
    /** Under 18: a parent or guardian signs. */
    minor: z.boolean(),
    dentistName: z.string(),
    text: ConsentWords,
    items: z.array(ConsentTreatment),
    line: z.string().nullable(),
  })
  .meta({ id: 'ConsentPageContent' });
export type ConsentPageContent = z.infer<typeof ConsentPageContent>;
export const ConsentPage = z
  .object({
    state: ConsentPageState,
    clinicName: z.string(),
    logo: PrintImageUrl.nullable(),
    /** Whose password takes the device back. */
    memberName: z.string(),
    /** Null: signed, or taken elsewhere meanwhile; there is nothing to sign. */
    content: ConsentPageContent.nullable(),
    number: DocumentNumber.nullable(),
    signedAt: Stamp.nullable(),
  })
  .meta({ id: 'ConsentPage' });
export type ConsentPage = z.infer<typeof ConsentPage>;

export const SignConsentRequest = z
  .strictObject({
    commandId: z.uuid(),
    ...ConsentSignerInput.shape,
    signature: PlanSignature,
  })
  .meta({ id: 'SignConsentRequest' });
export type SignConsentRequest = z.infer<typeof SignConsentRequest>;
export const ConsentSigned = z
  .object({ number: DocumentNumber, signedAt: Stamp })
  .meta({ id: 'ConsentSigned' });
export type ConsentSigned = z.infer<typeof ConsentSigned>;
export const ReturnDeviceRequest = z
  .strictObject({ password: z.string().min(1).max(128) })
  .meta({ id: 'ReturnDeviceRequest' });
export type ReturnDeviceRequest = z.infer<typeof ReturnDeviceRequest>;
/** Where the member goes on; null: that consent is no longer in the hands of this device. */
export const DeviceReturned = z
  .object({ consentId: z.uuid().nullable(), patientId: z.uuid().nullable() })
  .meta({ id: 'DeviceReturned' });
export type DeviceReturned = z.infer<typeof DeviceReturned>;

export const consentPage = defineContract({
  operationId: 'consentPage',
  method: 'GET',
  path: '/consent-page',
  summary: 'What the patient reads, in a session locked for them (audited)',
  responses: { 200: ConsentPage, 409: ErrorEnvelope },
});
export const consentPageSign = defineContract({
  operationId: 'consentPageSign',
  method: 'POST',
  path: '/consent-page/sign',
  summary: 'The signature: issues the numbered document',
  // The same command again answers 200 with the number. 400 `empty_signature`, `guardian_needed`
  // (under 18 without a relation, or an adult another person signs for without the reason); 409
  // `already_signed` with `consentNumber`, `not_with_patient` (taken elsewhere); 503
  // `storage_unavailable`: nothing was issued.
  request: { body: SignConsentRequest },
  responses: {
    200: ConsentSigned,
    409: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});
export const consentPageLeave = defineContract({
  operationId: 'consentPageLeave',
  method: 'POST',
  path: '/consent-page/leave',
  summary: '«لا أريد التوقيع الآن»; the session stays locked',
  responses: { 204: null, 409: ErrorEnvelope },
});
export const consentPageReturn = defineContract({
  operationId: 'consentPageReturn',
  method: 'POST',
  path: '/consent-page/return',
  summary: 'The member takes the device back with their password',
  // 401 `wrong_password`: the session stays, locked; 429 `phone_locked` with `until`.
  request: { body: ReturnDeviceRequest },
  responses: { 200: DeviceReturned, 401: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});
