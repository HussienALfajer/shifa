// A new session id that is no new session (slice A-01-06): the same person in the same clinic after a
// second factor, or after a change they asked for. What is cached stays theirs.
import type { SignedIn } from './branch-change/follow.ts';
import { owesMfa } from './guard.ts';
import { type SessionState, takeOwnRotation } from './session.ts';

/**
 * A new session id for the same person and clinic, from a session that still owed the second
 * factor to one that passed it: the cookie rotated by enrol/confirm or the challenge.
 */
export function isMfaRotation(previous: SessionState | undefined, next: SignedIn): boolean {
  if (previous?.kind !== 'signed-in') return false;
  const a = previous.session;
  const b = next.session;
  // Before the second factor no clinic route answers, so nothing cached belongs to a clinic: a
  // session that had none may name one now.
  const sameClinic = a.tenantId === b.tenantId || a.tenantId === null;
  // `owesMfa`, not "not verified": a staff session without TOTP is complete and reads clinic
  // routes; its successor gets no exception (security review L3).
  return a.userId === b.userId && sameClinic && owesMfa(a) && b.mfa === 'verified';
}

/**
 * A rotation this tab asked for (a change of password, a TOTP enrolment from My account): the
 * same person, clinic and branch, from the session id it named (`expectOwnRotation`).
 */
export function isOwnRotation(previous: SessionState | undefined, next: SignedIn): boolean {
  if (previous?.kind !== 'signed-in') return false;
  const a = previous.session;
  const b = next.session;
  if (a.userId !== b.userId || a.tenantId !== b.tenantId || a.branchId !== b.branchId) {
    return false;
  }
  return takeOwnRotation(a.sessionId);
}
