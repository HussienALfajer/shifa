// Verifying a patient's phone at reception (spec A-09 criteria 28, 44; MSG-21; slice A-09-02; the
// screen contract's rows of «توثيق هاتف مريض»). The patient's phone shows a claim code; reception
// types or scans it, checks the person and confirms. It verifies the phone only and links no chart.
// The code travels in a body, never in a path. The age is worked out on the client, as in PatientCard.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { PatientCard } from './patient-card.ts';

const Stamp = z.iso.datetime();

export const PhoneClaimFind = z
  .strictObject({
    /** As typed or scanned; case and Arabic digits are folded by the server. */
    code: z.string().min(1).max(32),
  })
  .meta({ id: 'PhoneClaimFind' });
export type PhoneClaimFind = z.infer<typeof PhoneClaimFind>;

export const PhoneClaimChart = z
  .object({
    patientId: z.uuid(),
    name: z.string(),
    fileNumber: PatientCard.shape.fileNumber,
    sex: PatientCard.shape.sex,
    birthDate: PatientCard.shape.birthDate,
    birthDateEstimated: z.boolean(),
  })
  .meta({ id: 'PhoneClaimChart' });

/**
 * `identity` (A-11b-04): the person asks for an account that a proven phone alone does not open;
 * reception answers from their identity paper with `POST /patients/identity-claims/:id/confirm`.
 */
export const PhoneClaimKind = z.enum(['phone', 'identity']).meta({ id: 'PhoneClaimKind' });
export const PhoneClaim = z
  .object({
    kind: PhoneClaimKind,
    claimId: z.uuid(),
    /** Null of `identity`: reception is not told whose number it is. */
    phone: z.string().nullable(),
    expiresAt: Stamp,
    /** The charts on this phone in this clinic; none is an answer too. */
    charts: z.array(PhoneClaimChart),
  })
  .meta({ id: 'PhoneClaim' });
export type PhoneClaim = z.infer<typeof PhoneClaim>;

export const PhoneClaimConfirm = z
  .strictObject({
    commandId: z.uuid(),
    /** Reception saw the person and checked who they are. */
    personPresent: z.literal(true),
  })
  .meta({ id: 'PhoneClaimConfirm' });
export type PhoneClaimConfirm = z.infer<typeof PhoneClaimConfirm>;

export const PhoneClaimVerified = z
  .object({ verifiedAt: Stamp })
  .meta({ id: 'PhoneClaimVerified' });
export type PhoneClaimVerified = z.infer<typeof PhoneClaimVerified>;

export const PhoneClaimParams = z.object({ id: z.uuid() }).meta({ id: 'PhoneClaimParams' });

export const phoneClaimFind = defineContract({
  operationId: 'phoneClaimFind',
  method: 'POST',
  path: '/patients/phone-claims/find',
  summary: 'The phone behind a claim code and its charts in this clinic (audited)',
  request: { body: PhoneClaimFind },
  // 404 `code_unknown`; 410 `code_expired`; 429 `rate_limited`.
  responses: {
    200: PhoneClaim,
    403: ErrorEnvelope,
    404: ErrorEnvelope,
    410: ErrorEnvelope,
    429: ErrorEnvelope,
  },
});

export const phoneClaimConfirm = defineContract({
  operationId: 'phoneClaimConfirm',
  method: 'POST',
  path: '/patients/phone-claims/:id/confirm',
  summary: 'Confirm that the person holding the claimed phone is present',
  request: { params: PhoneClaimParams, body: PhoneClaimConfirm },
  // 404 `code_unknown`; 409 `claim_used`; 410 `code_expired`.
  responses: {
    200: PhoneClaimVerified,
    403: ErrorEnvelope,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
    410: ErrorEnvelope,
  },
});
