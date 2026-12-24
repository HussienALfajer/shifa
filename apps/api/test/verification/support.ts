// Helpers of the phone verification tests (A-09-02): a proof started as a browser starts it, and the
// message its owner sends from the phone to the platform's number.
import { PhoneProof } from '@shifa/contracts';
import type { LightMyRequestResponse } from 'fastify';
import { PROOF_COOKIE } from '../../src/modules/identity/proof-keys.ts';
import { chatOf, type MessagingWorld, PLATFORM_SESSION } from '../messaging/support.ts';

let hosts = 0;
/** A network of its own per call, so no test meets another's limit. */
export function freshIp(): string {
  hosts += 1;
  return `198.51.${String(Math.floor(hosts / 250))}.${String((hosts % 250) + 1)}`;
}

export interface Device {
  ip?: string;
  cookie?: string | undefined;
}

export const startReset = (w: MessagingWorld, phone: string, device: Device = {}) =>
  w.app.app.inject({
    method: 'POST',
    url: '/auth/password-reset',
    remoteAddress: device.ip ?? freshIp(),
    headers: device.cookie === undefined ? {} : { cookie: device.cookie },
    payload: { phone },
  });

export const startMyPhone = (w: MessagingWorld, session: string, device: Device = {}) =>
  w.app.app.inject({
    method: 'POST',
    url: '/me/phone/verification',
    remoteAddress: device.ip ?? freshIp(),
    headers: { cookie: [session, device.cookie].filter(Boolean).join('; ') },
  });

/** The proof cookie an answer set, as the browser sends it back. */
export function proofCookie(res: LightMyRequestResponse): string {
  const line = [res.headers['set-cookie'] ?? []]
    .flat()
    .find((l) => l.startsWith(`${PROOF_COOKIE}=`));
  if (!line) throw new Error(`no proof cookie (status ${String(res.statusCode)})`);
  return line.split(';')[0] ?? '';
}

/** A started proof: its id, its code and the cookie of its device. */
export function started(res: LightMyRequestResponse) {
  if (res.statusCode !== 201) throw new Error(`proof: ${String(res.statusCode)} ${res.body}`);
  const { id, code, phrase } = PhoneProof.parse(res.json());
  return { id, text: `${phrase} ${code ?? ''}`, code: code ?? '', cookie: proofCookie(res) };
}

/** `phone` writes `body` to the platform's number, a second after the last message. */
export async function writesTo(w: MessagingWorld, phone: string, body: string): Promise<void> {
  w.clock.advanceBy(1000);
  const sent = await w.platform.inbound(PLATFORM_SESSION, { from: chatOf(phone), body });
  if (sent.status !== 204) throw new Error(`webhook: ${String(sent.status)}`);
  await w.settled();
}
