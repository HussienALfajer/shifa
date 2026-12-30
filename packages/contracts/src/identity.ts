// Sign-in and sessions (A-01a criteria 6–10). The session travels in an HttpOnly cookie, never in
// a body: these schemas carry ids, times and the active clinic only, never a token or a phone.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

/** Phone as typed (normalised by the server with normalisePhone()) and password. */
export const SignInRequest = z
  .object({
    phone: z.string().min(1).max(32),
    password: z.string().min(1).max(128),
  })
  .meta({ id: 'SignInRequest' });
export type SignInRequest = z.infer<typeof SignInRequest>;

export const SessionRole = z
  .enum(['owner', 'doctor', 'receptionist', 'assistant', 'accountant'])
  .meta({ id: 'SessionRole' });
export type SessionRole = z.infer<typeof SessionRole>;

/** A role the person holds in the active clinic: tenant-wide (branchId null) or in one branch. */
export const SessionRoleAssignment = z
  .object({
    role: SessionRole,
    tenantId: z.uuid(),
    branchId: z.uuid().nullable(),
  })
  .meta({ id: 'SessionRoleAssignment' });

/**
 * The session's second factor (A-01a criteria 11, 12): `none` (no TOTP enrolled), `pending`
 * (enrolled, challenge not yet passed in this session), `verified` (passed in this session).
 */
export const MfaState = z.enum(['none', 'pending', 'verified']).meta({ id: 'MfaState' });
export type MfaState = z.infer<typeof MfaState>;

/**
 * A support session (A-02 criteria 11, 13; ADR-0050): the super admin reads `tenantId` as its
 * owner, read-only, until `expiresAt`. Clinic web shows the full support banner above every page
 * (time left from `expiresAt − now`, the server's time) and draws write actions disabled.
 */
export const SupportSessionView = z
  .object({
    grantId: z.uuid(),
    clinicName: z.string(),
    reason: z.string(),
    expiresAt: z.iso.datetime(),
    /** The server's time, so time left does not trust the device clock. */
    now: z.iso.datetime(),
  })
  .meta({ id: 'SupportSessionView' });
export type SupportSessionView = z.infer<typeof SupportSessionView>;

/** The signed-in person's current session: who, where, and when it ends. */
export const SessionView = z
  .object({
    userId: z.uuid(),
    sessionId: z.uuid(),
    /** A super admin (admin web); never a clinic role. */
    platformAdmin: z.boolean(),
    mfa: MfaState,
    /**
     * True when this person must enrol TOTP before anything else (owners, super admins). With
     * `mfa: 'pending'`, anyone must pass the challenge first.
     */
    mfaRequired: z.boolean(),
    /** Active clinic; null when the person has none or must choose (A-01-05). */
    tenantId: z.uuid().nullable(),
    branchId: z.uuid().nullable(),
    roles: z.array(SessionRoleAssignment),
    /**
     * A-03-07 (criterion 23): the permission keys this person holds in the active clinic and
     * branch, the member's sensitive overrides applied (empty without a clinic), sorted. The
     * screens show only what these allow; the server still checks each route.
     */
    permissions: z.array(z.string()),
    /** The idle limit that applies: the clinic's setting, or 15 without a clinic. */
    idleMinutes: z.int().min(1),
    /** When the session ends unless another request comes first (warning one minute before). */
    idleExpiresAt: z.iso.datetime(),
    /** When the session ends however active (12 h after sign-in). */
    absoluteExpiresAt: z.iso.datetime(),
    /** The support grant this session reads the clinic under; null for every other session. */
    support: SupportSessionView.nullable(),
    /** The session's clinic is suspended, so it has none; absent otherwise (A-12-04, OD-274). */
    suspended: z.boolean().exactOptional(),
    /**
     * With `suspended`: whether the person owns that clinic and may open «تصدير بيانات العيادة»,
     * the one page open there. In a clinic that is not, `permissions` holds `clinic.export`.
     */
    exportAllowed: z.boolean().exactOptional(),
    /**
     * The device is with a patient (B-02-09): only `/consent-page` answers, every other route 423
     * `with_patient`. The clinic, the roles and the permissions are left out meanwhile; absent otherwise.
     */
    withPatient: z.literal(true).exactOptional(),
  })
  .meta({ id: 'SessionView' });
export type SessionView = z.infer<typeof SessionView>;

/** One of the person's sessions, for «جلساتي» (criterion 10). */
export const SessionSummary = z
  .object({
    id: z.uuid(),
    /** Android, iPhone, iPad, Windows, macOS, Linux; null when unknown. */
    device: z.string().nullable(),
    /** Chrome, Edge, Firefox, Safari, Samsung Internet, Opera; null when unknown. */
    browser: z.string().nullable(),
    createdAt: z.iso.datetime(),
    lastActiveAt: z.iso.datetime(),
    /** The session this request came with. */
    current: z.boolean(),
  })
  .meta({ id: 'SessionSummary' });
export type SessionSummary = z.infer<typeof SessionSummary>;

export const SessionList = z
  .object({ sessions: z.array(SessionSummary) })
  .meta({ id: 'SessionList' });
export type SessionList = z.infer<typeof SessionList>;

export const EndedSessions = z.object({ ended: z.int().min(0) }).meta({ id: 'EndedSessions' });
export type EndedSessions = z.infer<typeof EndedSessions>;

export const SessionIdParams = z.object({ id: z.uuid() }).meta({ id: 'SessionIdParams' });

/** Public. 401 `invalid_credentials` (one answer for a wrong phone or password); 429 locks. */
export const authSignIn = defineContract({
  operationId: 'authSignIn',
  method: 'POST',
  path: '/auth/sign-in',
  summary: 'Sign in with phone and password; sets the session cookie',
  public: true,
  request: { body: SignInRequest },
  responses: { 200: SessionView, 401: ErrorEnvelope, 429: ErrorEnvelope },
});

export const authSignOut = defineContract({
  operationId: 'authSignOut',
  method: 'POST',
  path: '/auth/sign-out',
  summary: 'End this session and clear the cookie',
  responses: { 204: null },
});

export const authSession = defineContract({
  operationId: 'authSession',
  method: 'GET',
  path: '/auth/session',
  summary: 'The current session',
  responses: { 200: SessionView },
});

export const authSessions = defineContract({
  operationId: 'authSessions',
  method: 'GET',
  path: '/auth/sessions',
  summary: 'The signed-in person’s sessions',
  responses: { 200: SessionList },
});

export const authEndSession = defineContract({
  operationId: 'authEndSession',
  method: 'DELETE',
  path: '/auth/sessions/:id',
  summary: 'End one of the signed-in person’s sessions',
  request: { params: SessionIdParams },
  responses: { 204: null, 404: ErrorEnvelope },
});

export const authEndOtherSessions = defineContract({
  operationId: 'authEndOtherSessions',
  method: 'POST',
  path: '/auth/sessions/end-others',
  summary: 'End every session of the signed-in person but this one',
  responses: { 200: EndedSessions },
});

/** The signed-in person (A-01a criterion 10a). The phone goes to its owner only. */
export const MyProfile = z
  .object({
    userId: z.uuid(),
    name: z.string(),
    phoneE164: z.string(),
    /** When the person proved the phone is theirs (A-09-02); null: not yet, or changed since. */
    phoneVerifiedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'MyProfile' });
export type MyProfile = z.infer<typeof MyProfile>;

/** Before MFA too: the challenge screen greets the person by name. */
export const meProfile = defineContract({
  operationId: 'meProfile',
  method: 'GET',
  path: '/me',
  summary: 'The signed-in person’s own profile',
  responses: { 200: MyProfile },
});

export const ChangePasswordRequest = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(1).max(128),
  })
  .meta({ id: 'ChangePasswordRequest' });
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequest>;

/**
 * A-01a criterion 10b (OD-92): every other session of the person ends and this one is rotated
 * (cookie set). 400 `password_too_short`, `password_common`, `password_contains_phone`,
 * `password_unchanged`; 401 `invalid_credentials` (wrong current password, counted toward the
 * phone lock); 429 `phone_locked` with `until`.
 */
export const authChangePassword = defineContract({
  operationId: 'authChangePassword',
  method: 'POST',
  path: '/auth/password',
  summary: 'Change the signed-in person’s password; ends their other sessions',
  request: { body: ChangePasswordRequest },
  responses: { 200: SessionView, 400: ErrorEnvelope, 401: ErrorEnvelope, 429: ErrorEnvelope },
});
