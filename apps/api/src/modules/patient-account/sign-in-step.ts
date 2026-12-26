// What a patient's sign-in answers at each step (spec A-11a criterion 18; spec A-11b criteria 2, 3, 74;
// slices A-11a-04, A-11b-04), whatever the service did to get there.
import type { PatientSignIn, ReceptionCode } from '@shifa/contracts';
import { type ProofRow, usableUntil } from '../identity/index.ts';
import type { SessionCredential } from './patient-sessions.ts';
import { patientCookieFor } from './session-cookie.ts';
import type { SignInRow } from './sign-in-wait.ts';

/** The answer without its hold, which online booking adds. */
export interface SignInStep extends Omit<PatientSignIn, 'hold'> {
  holdId: string | null;
  /** Set when this call opened the account in a browser: the session's cookie. */
  cookie: string | null;
  /** The account it opened, with the cookie; never in an answer. */
  accountId: string | null;
  /** An account that was there before: its phones hear of the new session, or of what waits. */
  tell: { accountId: string; sourceId: string; opensAt: Date | null } | null;
}

/** What a request to go on with a sign-in carries. */
export interface SignInDevice {
  requestId: string;
  proofCookie: string | undefined;
  session: SessionCredential;
}

export const stepOf = (
  signIn: SignInRow,
  of: Pick<SignInStep, 'state'> &
    Partial<Omit<SignInStep, 'state' | 'expiresAt' | 'holdId'>> & { expiresAt: Date },
): SignInStep => ({
  next: null,
  birthYearOf: null,
  attemptsLeft: null,
  identity: null,
  deletesOn: null,
  token: null,
  cookie: null,
  accountId: null,
  opensAt: null,
  tell: null,
  ...of,
  expiresAt: of.expiresAt.toISOString(),
  holdId: signIn.holdId,
});

export const overStep = (proof: ProofRow, signIn: SignInRow): SignInStep =>
  stepOf(signIn, { state: 'expired', expiresAt: usableUntil(proof) });

export const nextOf = (deletesOn: Date | null): Pick<SignInStep, 'next' | 'deletesOn'> =>
  deletesOn === null
    ? { next: 'open', deletesOn: null }
    : { next: 'restore', deletesOn: deletesOn.toISOString() };

/** The session's secret once more, as its opening gave it. */
export const sayAgain = ({ client, secret }: { client: SignInRow['client']; secret: string }) =>
  client === 'web' ? { cookie: patientCookieFor(secret) } : { token: secret };

/** A code for reception, as its screen shows it: the QR holds the code itself. */
export const receptionCode = (made: { code: string; expiresAt: Date }): ReceptionCode => ({
  code: made.code,
  qr: made.code,
  expiresAt: made.expiresAt.toISOString(),
});
