// The stand-in API's half of deleting an account on the web (slice A-11b-06): one proof, the code of a
// reception, and the account it finds. Nothing of the account is answered before the proof.
import { DELETION_PHRASE, type PhoneProof, type WebDeletion } from '@shifa/contracts';

const inMinutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();
export const DELETES_ON = '2027-01-06T09:00:00.000Z';

export interface Deletable {
  read: Pick<WebDeletion, 'state' | 'next'> & Partial<WebDeletion>;
  /** Minutes a reception's code is given. */
  claimFor: number;
  /** The next confirming of a clinic's word waits a day. */
  holds: boolean;
}
export const newDeletable = (): Deletable => ({
  read: { state: 'waiting', next: null },
  claimFor: 10,
  holds: true,
});

export const provenWith = (upcoming: number): Deletable['read'] => ({
  state: 'verified',
  next: upcoming === 0 ? 'confirm' : 'appointments',
  plan: { upcoming, cancellable: Math.max(upcoming - 1, 0), days: 14, inOneClinic: false },
});
/** A reception alone confirmed the number: the first confirming begins a day's wait. */
export const provenByClinic = (upcoming: number): Deletable['read'] => {
  const { plan, ...read } = provenWith(upcoming);
  return { ...read, plan: plan ? { ...plan, inOneClinic: true } : null };
};
export const heldUntilTomorrow = (): Deletable['read'] => ({
  state: 'verified',
  next: 'waiting',
  opensAt: inMinutes(24 * 60),
  expiresAt: inMinutes(48 * 60),
});
export const asksYear = (): Deletable['read'] => ({
  state: 'verified',
  next: 'birth_year',
  birthYearOf: 'holder',
  attemptsLeft: 3,
});

const readOf = ({ read }: Deletable): WebDeletion => ({
  expiresAt: inMinutes(9),
  birthYearOf: null,
  attemptsLeft: null,
  opensAt: null,
  plan: null,
  deletion: null,
  ...read,
});

type Body = Record<string, unknown> | undefined;
type Said =
  | { status: number; body: unknown; cookies?: string[] }
  | { status: number; code: string; more: object };
type Route = (of: Deletable, body: Body, id: string) => Said;

const start: Route = (of, body, id) => {
  of.read = { state: 'waiting', next: null };
  const message = body?.['way'] !== 'reception';
  const proof: PhoneProof = {
    id,
    code: message ? 'K7M4PX' : null,
    phrase: message ? DELETION_PHRASE : '',
    platformPhone: message ? '+963930000199' : '',
    expiresAt: inMinutes(10),
    state: 'waiting',
  };
  const cookies = ['__Host-shifa.proof=device; Path=/; Secure; HttpOnly; SameSite=Lax'];
  return { status: 201, body: proof, cookies };
};

const claim: Route = ({ claimFor }) => ({
  status: 201,
  body: { code: '7Q2M8D', qr: 'shifa:7Q2M8D', expiresAt: inMinutes(claimFor) },
});

const birthYear: Route = (of, body) => {
  if (body?.['year'] === 1984) {
    of.read = provenWith(4);
    return { status: 200, body: readOf(of) };
  }
  const attemptsLeft = (of.read.attemptsLeft ?? 3) - 1;
  of.read = { ...of.read, attemptsLeft, next: attemptsLeft === 0 ? 'reception' : 'birth_year' };
  return { status: 409, code: 'year_wrong', more: { attemptsLeft } };
};

const confirm: Route = (of, body) => {
  const { plan } = of.read;
  if (plan?.inOneClinic === true && of.holds) {
    of.holds = false;
    of.read = heldUntilTomorrow();
  } else if (of.read.next !== 'done') {
    const cancelled = body?.['appointments'] === 'cancel' ? (plan?.cancellable ?? 0) : 0;
    const kept = (plan?.upcoming ?? 0) - cancelled;
    const deletion = { deletesOn: DELETES_ON, cancelled, kept };
    of.read = { state: 'verified', next: 'done', deletion };
  }
  return { status: 200, body: readOf(of) };
};

export const DELETION: Record<string, Route> = {
  'POST /public/account-deletion': start,
  'GET /public/account-deletion/:id': (of) => ({ status: 200, body: readOf(of) }),
  'POST /public/account-deletion/:id/claim': claim,
  'POST /public/account-deletion/:id/identity-claim': claim,
  'POST /public/account-deletion/:id/birth-year': birthYear,
  'POST /public/account-deletion/:id/confirm': confirm,
};
