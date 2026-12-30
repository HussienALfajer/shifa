// The error codes of consents (B-02-09), a part of `ErrorCode`, and what they say more (errors.ts).
import { z } from 'zod';
import { DocumentNumber } from './clinical-prescription-shapes.ts';
import { ConsentOffer } from './error-shapes.ts';

export const CONSENT_ERRORS = [
  // 423 on every route but three while a patient holds the device; the patient's page in a session
  // that is not locked for one, or whose consent was taken elsewhere
  'with_patient',
  'not_with_patient',
  // a second signature (with `consentNumber`); the password that takes the device back
  'already_signed',
  'wrong_password',
  // no text of the kind, the clinic's own or Shifa's (with `consentOffers`)
  'no_text',
  // Shifa's texts: a second review of a version by a dentist, or by a lawyer
  'reviewed_by_this_profession',
] as const;

export const CONSENT_ERROR_DETAILS = {
  /** The number it was signed under: only with `already_signed`. */
  consentNumber: DocumentNumber.optional(),
  /** What there is instead: only with `no_text`. */
  consentOffers: z.array(ConsentOffer).optional(),
};
