// Proving that a person owns a phone, without SMS (spec A-09 criteria 24–30, 44, 45, 57; MSG-20 to
// MSG-22, MSG-24; slice A-09-02; ADR-0036). The device gets a code valid 10 minutes; the person sends
// it from the phone to the platform's WhatsApp number after a fixed phrase. The proof belongs to the
// device by an HttpOnly cookie; the code is answered once and stored only as a keyed hash.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { MyClinics } from './switcher.ts';

const Stamp = z.iso.datetime();

/** Before the code in the message; a code without it proves nothing (ADR-0036). */
export const PROOF_PHRASE = 'رمز التحقق في شفاء:';
/**
 * The same for a forgotten password: the message itself says what it allows, so nobody can be
 * talked into sending it as an ordinary verification (ADR-0061). A code counts only after the
 * phrase of what it was asked for.
 */
export const PASSWORD_PHRASE = 'أطلب كلمة مرور جديدة لحسابي في شفاء:';
/** The same, for a patient's account that gets another number, and for one to delete (A-11b-04). */
export const NEW_PHONE_PHRASE = 'أطلب نقل حساب مريض في شفاء إلى هذا الرقم:';
export const DELETION_PHRASE = 'أطلب حذف حسابي في شفاء:';
/** Letters and digits nobody mistakes for one another. */
export const PROOF_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const PROOF_CODE_LENGTH = 6;

export const PROOF_RULES = {
  /** A code is valid this long, and a proven phone may set a password this long. */
  minutes: 10,
} as const;

/**
 * `hidden_number`: the code came, but WhatsApp hides the sender's number (criterion 27).
 * `wrong_sender`: it came from another phone. The right phone may still send it after either.
 */
export const PhoneProofState = z
  .enum(['waiting', 'hidden_number', 'wrong_sender', 'expired', 'verified'])
  .meta({ id: 'PhoneProofState' });
export type PhoneProofState = z.infer<typeof PhoneProofState>;

/**
 * How a patient will prove the phone, when not by the message: at a clinic's reception, with the code
 * of the proof's `claim`. It answers also while nobody would read a message, and counts apart.
 */
export const ProofWay = z.enum(['reception']).meta({ id: 'ProofWay' });
export type ProofWay = z.infer<typeof ProofWay>;

export const PhoneProof = z
  .object({
    id: z.uuid(),
    /** Only in the answer that started it; null in every later read, and with `way` `reception`. */
    code: z.string().nullable(),
    /** What the message says before the code, by what is asked: show it, never one of your own. */
    phrase: z.string(),
    /**
     * The platform's number: the page builds the `wa.me` link, and on a computer its QR. Empty with
     * `way` `reception`: there is no message to send.
     */
    platformPhone: z.string(),
    expiresAt: Stamp,
    state: PhoneProofState,
  })
  .meta({ id: 'PhoneProof' });
export type PhoneProof = z.infer<typeof PhoneProof>;

export const PasswordResetRequest = z
  .strictObject({ phone: z.string().min(1).max(32) })
  .meta({ id: 'PasswordResetRequest' });
export type PasswordResetRequest = z.infer<typeof PasswordResetRequest>;

/**
 * Once the phone is proven: `can_set` a password, or `not_here` (an owner, a super admin or a number
 * without an account: one answer for all, criterion 45). Null before that.
 */
export const PasswordResetResult = z
  .enum(['can_set', 'not_here'])
  .meta({ id: 'PasswordResetResult' });

export const PasswordResetStatus = z
  .object({ state: PhoneProofState, expiresAt: Stamp, result: PasswordResetResult.nullable() })
  .meta({ id: 'PasswordResetStatus' });
export type PasswordResetStatus = z.infer<typeof PasswordResetStatus>;

export const PasswordResetComplete = z
  .strictObject({ password: z.string().min(1).max(128) })
  .meta({ id: 'PasswordResetComplete' });
export type PasswordResetComplete = z.infer<typeof PasswordResetComplete>;

export const PhoneProofParams = z.object({ id: z.uuid() }).meta({ id: 'PhoneProofParams' });

export const InvitationParams = z.object({ id: z.uuid() }).meta({ id: 'InvitationParams' });

export const passwordResetStart = defineContract({
  operationId: 'passwordResetStart',
  method: 'POST',
  path: '/auth/password-reset',
  summary: 'Forgotten password: a code to send from the phone; one answer for every number',
  public: true,
  request: { body: PasswordResetRequest },
  // 429 `rate_limited` with `until`, by device and address, never by number; 503 `verification_down`.
  responses: {
    201: PhoneProof,
    400: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const passwordResetRead = defineContract({
  operationId: 'passwordResetRead',
  method: 'GET',
  path: '/auth/password-reset/:id',
  summary: 'How a forgotten-password proof stands, for the device that started it',
  public: true,
  request: { params: PhoneProofParams },
  responses: { 200: PasswordResetStatus, 404: ErrorEnvelope },
});

export const passwordResetComplete = defineContract({
  operationId: 'passwordResetComplete',
  method: 'POST',
  path: '/auth/password-reset/:id/complete',
  summary: 'Set a new password after the proof; every session ends and none starts',
  public: true,
  request: { params: PhoneProofParams, body: PasswordResetComplete },
  // 400 names the password rule; 404 another device; 410 `proof_expired`.
  responses: { 204: null, 400: ErrorEnvelope, 404: ErrorEnvelope, 410: ErrorEnvelope },
});

export const myPhoneVerify = defineContract({
  operationId: 'myPhoneVerify',
  method: 'POST',
  path: '/me/phone/verification',
  summary: 'Prove the signed-in person’s own phone',
  responses: { 201: PhoneProof, 429: ErrorEnvelope, 503: ErrorEnvelope },
});

export const myPhoneVerification = defineContract({
  operationId: 'myPhoneVerification',
  method: 'GET',
  path: '/me/phone/verification/:id',
  summary: 'How the proof of the signed-in person’s phone stands',
  request: { params: PhoneProofParams },
  responses: { 200: PhoneProof, 404: ErrorEnvelope, 503: ErrorEnvelope },
});

export const myInvitationAccept = defineContract({
  operationId: 'myInvitationAccept',
  method: 'POST',
  path: '/me/invitations/:id/accept',
  summary: 'Join a clinic that invited the signed-in person’s verified phone',
  request: { params: InvitationParams },
  // 409 `phone_unverified`; 410 `invitation_expired`; 404 not an invitation of this phone.
  responses: { 200: MyClinics, 404: ErrorEnvelope, 409: ErrorEnvelope, 410: ErrorEnvelope },
});

export const myInvitationDecline = defineContract({
  operationId: 'myInvitationDecline',
  method: 'POST',
  path: '/me/invitations/:id/decline',
  summary: 'Decline a clinic’s invitation of the signed-in person’s verified phone',
  request: { params: InvitationParams },
  responses: { 200: MyClinics, 404: ErrorEnvelope, 409: ErrorEnvelope, 410: ErrorEnvelope },
});
