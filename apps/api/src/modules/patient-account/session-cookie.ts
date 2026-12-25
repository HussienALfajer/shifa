// The patient's session cookie (ADR-0063; A-11a-04): 32 random bytes, stored as their SHA-256 only.
// Its name is no staff cookie's, so neither side ever reads the other's session.
import { createHash, randomBytes } from 'node:crypto';
import { PATIENT_RULES } from '@shifa/contracts';

export const PATIENT_COOKIE = '__Host-shifa.patient';
const DAY_SECONDS = 86_400;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ATTRIBUTES = 'Path=/; HttpOnly; Secure; SameSite=Lax';

export const newPatientToken = (): string => randomBytes(32).toString('base64url');

export const patientCookieFor = (token: string): string =>
  `${PATIENT_COOKIE}=${token}; Max-Age=${String(PATIENT_RULES.sessionDays * DAY_SECONDS)}; ${ATTRIBUTES}`;

export const CLEAR_PATIENT_COOKIE = `${PATIENT_COOKIE}=; Max-Age=0; ${ATTRIBUTES}`;

/** The stored hash of a cookie's token, or null for none or a malformed one. */
export const tokenHashOf = (cookie: string | undefined): string | null =>
  cookie !== undefined && TOKEN.test(cookie)
    ? createHash('sha256').update(cookie).digest('hex')
    : null;
