// The keyed hashes and the device cookie of a phone's proof (A-09-02): the database never holds a
// code, a device secret or an address, and a proof or an inbound message never a number. Every key
// is derived from AUTH_HMAC_KEY with its own label, as ScreenDevices does; none is ever logged.
import { createHmac, randomBytes } from 'node:crypto';
import type { RequestMeta } from '../../platform/request-meta.ts';
import { networkOf } from './screen-devices.ts';

/** Ties a proof to the browser that asked for it; it opens nothing else. */
export const PROOF_COOKIE = '__Host-shifa.proof';
/** Three days: what reception alone confirmed waits one, and has one more to be opened in (ADR-0069). */
const KEPT_SECONDS = 3 * 86_400;
const SECRET = /^[A-Za-z0-9_-]{43}$/;

export const proofCookieFor = (secret: string): string =>
  `${PROOF_COOKIE}=${secret}; Max-Age=${String(KEPT_SECONDS)}; Path=/; HttpOnly; Secure; SameSite=Lax`;

/** A patient's sign-out: the device forgets the proofs and the times it held (A-11a-04). */
export const CLEAR_PROOF_COOKIE = `${PROOF_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;

/** What a proof reads of the request: its device's cookie and the address its limits count. */
export const proofRequest = (
  request: RequestMeta,
): { requestId: string; ip: string; cookie: string | undefined } => ({
  requestId: request.requestId,
  ip: request.ip,
  cookie: proofSecretOf(request),
});

/** The device's secret as sent: the patient app's header (A-11b-04), else the browser's cookie. */
export const proofSecretOf = (request: RequestMeta): string | undefined =>
  request.patientDevice ?? request.cookie(PROOF_COOKIE);

/** Sets the browser's cookie; the app keeps its secret itself. */
export function setProofCookie(request: RequestMeta, line: string): void {
  if (request.patientDevice === undefined) request.setCookie(line);
}

/** The device's secret from its cookie, or null for none or a malformed one. */
export const deviceSecretOf = (cookie: string | undefined): string | null =>
  cookie !== undefined && SECRET.test(cookie) ? cookie : null;

export const newDeviceSecret = (): string => randomBytes(32).toString('base64url');

type Kind = 'code' | 'claim' | 'device' | 'phone' | 'account' | 'network' | 'session';

export class ProofKeys {
  readonly #keys: Readonly<Record<Kind, Buffer>>;

  constructor(hmacKey: string) {
    const derive = (label: string) => createHmac('sha256', hmacKey).update(label).digest();
    this.#keys = {
      code: derive('shifa phone proof code'),
      claim: derive('shifa phone claim code'),
      device: derive('shifa phone proof device'),
      phone: derive('shifa phone proof phone'),
      account: derive('shifa patient account asks'),
      network: derive('shifa phone proof network'),
      session: derive('shifa phone proof session'),
    };
  }

  /**
   * The session that a proof opens for its device, 32 bytes as base64url: made again from the device's
   * secret, which is stored nowhere, when the answer that held it was lost (A-11a-04).
   */
  sessionOf(proofId: string, deviceSecret: string): string {
    const hmac = createHmac('sha256', this.#keys.session);
    return hmac.update(`${proofId}:${deviceSecret}`).digest('base64url');
  }

  /** The keyed hash of `value`, a code, a device's secret, an account's id or an E.164 number. */
  of(kind: Exclude<Kind, 'network'>, value: string): string {
    return createHmac('sha256', this.#keys[kind]).update(value).digest('hex');
  }

  /** An IPv4 address or an IPv6 /48, as the pairing codes of the waiting-room screens count. */
  network(ip: string): string {
    return createHmac('sha256', this.#keys.network).update(networkOf(ip)).digest('hex');
  }
}
