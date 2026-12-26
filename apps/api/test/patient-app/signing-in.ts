// Helpers of the tests of a phone that a reception confirmed (ADR-0069): two clinics with a reception
// each, the platform's WhatsApp and a push service, and a sign-in under way on a new phone. One world
// for each test file that starts it.
import { randomUUID } from 'node:crypto';
import { PatientSignIn, PhoneClaim, PhoneProof, ReceptionCode } from '@shifa/contracts';
import { patientAccount } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { expect } from 'vitest';
import { sessionCookie, signIn as staffSignIn } from '../identity/support.ts';
import { call, linkPlatform, type MessagingWorld, messagingWorld } from '../messaging/support.ts';
import { Browser } from '../online-booking/support.ts';
import { registered } from '../patients/support.ts';
import { activeMember, type Clinic } from '../team/support.ts';
import { writesTo } from '../verification/support.ts';
import { type FakePush, reachable, startFakePush } from './push.ts';
import { App, db, LAILA, ok, type Who } from './support.ts';

export const HOUR = 3_600_000;

/** A clinic and its reception, signed in again when hours have passed. */
export interface Desk {
  clinic: Clinic;
  phone: string;
  cookie: string;
}
export let push: FakePush;
export let w: MessagingWorld;
export let here: Desk;
export let there: Desk;

async function newDesk(): Promise<Desk> {
  const clinic = await w.clinic();
  const member = await activeMember(w, clinic, [{ role: 'receptionist', branchId: null }]);
  return { clinic, phone: member.phone, cookie: member.cookie };
}
export async function startDesks(seed: number): Promise<void> {
  push = await startFakePush();
  w = await messagingWorld(seed, push.options);
  await linkPlatform(w);
  here = await newDesk();
  there = await newDesk();
}
export async function closeDesks(): Promise<void> {
  await w.close();
  await push.close();
}

export const pass = async (hours: number) => {
  w.clock.advanceBy(hours * HOUR);
  for (const desk of [here, there]) {
    desk.cookie = sessionCookie(await staffSignIn(w.app, desk.phone));
  }
};
export const chartAt = (desk: Desk, phone: string, who: Who = LAILA) =>
  registered(w, desk.cookie, {
    contactPhone: phone,
    givenName: who.given,
    fatherName: who.father,
    familyName: who.family,
    birthDate: '1984-05-05',
    sex: 'female',
  });

/** A sign-in under way on a new phone. */
export class SigningIn {
  readonly browser = new Browser(w.app, 'app');
  readonly phone: string;
  id = '';

  constructor(phone: string) {
    this.phone = phone;
  }

  async start(): Promise<{ phrase: string; code: string | null }> {
    const body = { phone: this.phone, privacyVersion: 1, client: 'app' };
    const proof = PhoneProof.parse(ok(await this.browser.call('POST', '/patient/sign-in', body)));
    this.id = proof.id;
    return proof;
  }

  async read(): Promise<PatientSignIn> {
    return this.#took(await this.browser.call('GET', `/patient/sign-in/${this.id}`));
  }

  async say(body: { year: number } | { newHolder: true }): Promise<PatientSignIn> {
    return this.#took(await this.sayRaw(body));
  }

  sayRaw(body: { year: number } | { newHolder: true }) {
    return this.browser.call('POST', `/patient/sign-in/${this.id}/birth-year`, body);
  }

  codeRaw(of: 'claim' | 'identity-claim') {
    return this.browser.call('POST', `/patient/sign-in/${this.id}/${of}`);
  }

  async code(of: 'claim' | 'identity-claim'): Promise<string> {
    return ReceptionCode.parse(ok(await this.codeRaw(of))).code;
  }

  async app(): Promise<App> {
    const [row] = await db()
      .select({ id: patientAccount.id })
      .from(patientAccount)
      .where(eq(patientAccount.phoneE164, this.phone));
    if (!row) throw new Error('no account');
    return new App({ accountId: row.id, phone: this.phone, browser: this.browser });
  }

  #took(res: Awaited<ReturnType<Browser['call']>>): PatientSignIn {
    const read = PatientSignIn.parse(ok(res));
    this.browser.token = read.token ?? this.browser.token;
    return read;
  }
}

export const claimOf = async (desk: Desk, code: string) => {
  const res = await call(w.app, 'POST', '/patients/phone-claims/find', desk.cookie, { code });
  return PhoneClaim.parse(ok(res)).claimId;
};
/** `desk` reads the holder's identity paper for `code`, and it agrees. */
export async function showPaper(desk: Desk, code: string): Promise<void> {
  const url = `/patients/identity-claims/${await claimOf(desk, code)}/confirm`;
  const paper = { commandId: randomUUID(), ...LAILA, birthYear: 1984, idSeen: true };
  ok(await call(w.app, 'POST', url, desk.cookie, paper));
}
/** The phone proven by its own message. */
export async function byWhatsApp(phone: string): Promise<SigningIn> {
  const signing = new SigningIn(phone);
  const { phrase, code } = await signing.start();
  await writesTo(w, phone, `${phrase} ${code ?? ''}`);
  return signing;
}
/** The phone confirmed at `desk`. */
export async function byReception(desk: Desk, phone: string): Promise<SigningIn> {
  const signing = new SigningIn(phone);
  await signing.start();
  const claimId = await claimOf(desk, await signing.code('claim'));
  const body = { commandId: randomUUID(), personPresent: true };
  ok(await call(w.app, 'POST', `/patients/phone-claims/${claimId}/confirm`, desk.cookie, body));
  return signing;
}
/** An account with its holder, open on a phone that push reaches, last used two hours ago. */
export async function holderOf(phone = w.phone()): Promise<{ app: App; token: string }> {
  const signing = await byWhatsApp(phone);
  expect((await signing.read()).next).toBe('open');
  const app = await signing.app();
  await app.self();
  const token = await reachable(app);
  await pass(2);
  return { app, token };
}
