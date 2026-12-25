// A patient's phone with the app on it, for the journeys (slice A-11b-06): the requests the Flutter app
// sends (apps/patient-app/lib/src/api), at the API's own address, with the device's secret and the
// account's token in memory alone. The app's screens have their own tests; here the server and the
// clinic answer for real.
import { randomBytes, randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { PatientSignIn, PhoneProof, PrivacyText } from '@shifa/contracts';
import { PLATFORM, writes } from './phone.ts';
import { urls } from './run.ts';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

export class AppPhone {
  readonly #device = randomBytes(32).toString('base64url');
  #token: string | null = null;
  /** Every answer in words, as this phone got it: what a journey looks through. */
  readonly #heard: string[] = [];

  async #send(method: Method, path: string, body?: unknown): Promise<Response> {
    return fetch(`${urls().api}${path}`, {
      method,
      headers: {
        'x-shifa-app': 'android/1.0.0',
        'x-shifa-device': this.#device,
        ...(this.#token === null ? {} : { authorization: `Patient ${this.#token}` }),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  /** The body of a call that must answer `status`; only status and code are told on failure. */
  async call<T>(status: number, method: Method, path: string, body?: unknown): Promise<T> {
    const res = await this.#send(method, path, body);
    const text = await res.text();
    this.#heard.push(text);
    const answer = (text === '' ? null : JSON.parse(text)) as unknown;
    if (res.status !== status) {
      const code = (answer as { error?: { code?: string } } | null)?.error?.code ?? '';
      throw new Error(`the app's ${method} ${path} answered ${String(res.status)} ${code}`);
    }
    return answer as T;
  }

  /** The bytes of a paper, asked for again while the clinic's server still makes them. */
  async file(path: string): Promise<Buffer> {
    let bytes = Buffer.alloc(0);
    await expect(async () => {
      const res = await this.#send('GET', path);
      if (res.status !== 200) throw new Error(`the paper's file answered ${String(res.status)}`);
      bytes = Buffer.from(await res.arrayBuffer());
    }).toPass({ timeout: 30_000 });
    return bytes;
  }

  /** Whether any answer so far held `words`. */
  heard(words: string): boolean {
    return this.#heard.some((text) => text.includes(words));
  }

  /** Signs in by a message from this phone; answers what the account asks for next. */
  async signIn(phone: string): Promise<PatientSignIn['next']> {
    const { version } = await this.call<PrivacyText>(200, 'GET', '/public/privacy');
    const proof = await this.call<PhoneProof>(201, 'POST', '/patient/sign-in', {
      phone,
      privacyVersion: version,
      client: 'app',
      device: { model: 'Phone A1', appVersion: '1.0.0' },
    });
    await writes(PLATFORM, phone, `${proof.phrase} ${proof.code ?? ''}`);
    let next: PatientSignIn['next'] = null;
    await expect(async () => {
      const read = await this.call<PatientSignIn>(200, 'GET', `/patient/sign-in/${proof.id}`);
      if (read.token !== null) this.#token = read.token;
      next = read.next;
      if (next === null) throw new Error('the phone is not proven yet');
    }).toPass({ timeout: 20_000 });
    return next;
  }
}

/** The id of one command. */
export const commandId = () => randomUUID();
