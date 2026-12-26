// A phone that a reception confirmed (spec A-09 criteria 28, 44; spec A-11b criteria 1, 3, 8; ADR-0069):
// it serves the charts of the clinic that saw the person and no other's, and alone it opens no account
// that is there already nor takes its number: that account's phones are told, and it waits a day. The
// phone's own message proves it everywhere, as before.
import { createHmac, randomUUID } from 'node:crypto';
import { PatientSignIn, PhoneClaim, PhoneProof, ReceptionCode } from '@shifa/contracts';
import { auditEvent, patientAccount, patientSession } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ChartHashKey } from '../../src/modules/identity/index.ts';
import { sessionCookie, signIn as staffSignIn } from '../identity/support.ts';
import { call, linkPlatform, type MessagingWorld, messagingWorld } from '../messaging/support.ts';
import { Browser } from '../online-booking/support.ts';
import { registered } from '../patients/support.ts';
import { activeMember, type Clinic } from '../team/support.ts';
import { writesTo } from '../verification/support.ts';
import { type FakePush, reachable, startFakePush } from './push.ts';
import { App, db, LAILA, ok, said, type Who } from './support.ts';

const HOUR = 3_600_000;
let push: FakePush;
let w: MessagingWorld;

/** A clinic and its reception, signed in again when hours have passed. */
interface Desk {
  clinic: Clinic;
  phone: string;
  cookie: string;
}
let here: Desk;
let there: Desk;

async function newDesk(): Promise<Desk> {
  const clinic = await w.clinic();
  const member = await activeMember(w, clinic, [{ role: 'receptionist', branchId: null }]);
  return { clinic, phone: member.phone, cookie: member.cookie };
}
beforeAll(async () => {
  push = await startFakePush();
  w = await messagingWorld(2028_01_19, push.options);
  await linkPlatform(w);
  here = await newDesk();
  there = await newDesk();
}, 180_000);
afterAll(async () => {
  await w.close();
  await push.close();
});

const pass = async (hours: number) => {
  w.clock.advanceBy(hours * HOUR);
  for (const desk of [here, there]) {
    desk.cookie = sessionCookie(await staffSignIn(w.app, desk.phone));
  }
};
const chartAt = (desk: Desk, phone: string, who: Who = LAILA) =>
  registered(w, desk.cookie, {
    contactPhone: phone,
    givenName: who.given,
    fatherName: who.father,
    familyName: who.family,
    birthDate: '1984-05-05',
    sex: 'female',
  });

/** A sign-in under way on a new phone. */
class SigningIn {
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

  async code(of: 'claim' | 'identity-claim'): Promise<string> {
    const res = await this.browser.call('POST', `/patient/sign-in/${this.id}/${of}`);
    return ReceptionCode.parse(ok(res)).code;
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

const claimOf = async (desk: Desk, code: string) => {
  const res = await call(w.app, 'POST', '/patients/phone-claims/find', desk.cookie, { code });
  return PhoneClaim.parse(ok(res)).claimId;
};
/** The phone proven by its own message. */
async function byWhatsApp(phone: string): Promise<SigningIn> {
  const signing = new SigningIn(phone);
  const { phrase, code } = await signing.start();
  await writesTo(w, phone, `${phrase} ${code ?? ''}`);
  return signing;
}
/** The phone confirmed at `desk`. */
async function byReception(desk: Desk, phone: string): Promise<SigningIn> {
  const signing = new SigningIn(phone);
  await signing.start();
  const claimId = await claimOf(desk, await signing.code('claim'));
  const body = { commandId: randomUUID(), personPresent: true };
  ok(await call(w.app, 'POST', `/patients/phone-claims/${claimId}/confirm`, desk.cookie, body));
  return signing;
}
/** An account with its holder, open on a phone that push reaches, last used two hours ago. */
async function holderOf(phone = w.phone()): Promise<{ app: App; token: string }> {
  const signing = await byWhatsApp(phone);
  expect((await signing.read()).next).toBe('open');
  const app = await signing.app();
  await app.self();
  const token = await reachable(app);
  await pass(2);
  return { app, token };
}
const accountById = async (id: string) => {
  const [row] = await db().select().from(patientAccount).where(eq(patientAccount.id, id));
  return row;
};
/** The found chart's id, as only the server can make it. */
const foundId = (accountId: string, clinicId: string, patientId: string) =>
  createHmac('sha256', w.app.app.get(ChartHashKey).key)
    .update(`found-chart:${accountId}:${clinicId}:${patientId}`)
    .digest('base64url');

describe('the charts of the clinic that saw the person (A-09 criterion 44)', () => {
  it('lists and links those alone, until the phone itself writes', async () => {
    const phone = w.phone();
    const mine = await chartAt(here, phone);
    const other = await chartAt(there, phone);
    const signing = await byReception(here, phone);
    expect((await signing.read()).next).toBe('open');
    const app = await signing.app();
    const me = await app.self();
    const found = await app.found();
    expect(found.map((c) => c.id)).toEqual([foundId(app.accountId, here.clinic.clinicId, mine.id)]);
    const elsewhere = { id: foundId(app.accountId, there.clinic.clinicId, other.id) };
    expect(said(await app.linkRaw(elsewhere, me.id, 1984))).toEqual([404, 'not_found']);
    const [first] = found;
    if (!first) throw new Error('nothing found');
    await app.link(first, me.id, 1984);

    const again = await byWhatsApp(phone);
    expect((await again.read()).next).toBe('birth_year');
    expect((await again.say({ year: 1984 })).next).toBe('open');
    const whole = await again.app();
    expect(whole.accountId).toBe(app.accountId);
    expect((await whole.found()).map((c) => c.id).sort()).toEqual([first.id, elsewhere.id].sort());
    // What a reception opened before the phone spoke is over: it would see those files too.
    expect((await app.raw('GET', '/patient/session')).statusCode).toBe(401);
  });

  it('a session says where its phone was proven', async () => {
    const phone = w.phone();
    const signing = await byReception(there, phone);
    await signing.read();
    const { accountId } = await signing.app();
    const rows = await db()
      .select()
      .from(patientSession)
      .where(eq(patientSession.accountId, accountId));
    expect(rows.map((r) => r.provenIn)).toEqual([there.clinic.clinicId]);
  });
});

describe('an account that is there already (A-11b criteria 1, 3)', () => {
  it('waits a day after the right year, its phones told, and opens when nobody used it', async () => {
    const { app, token } = await holderOf();
    const signing = await byReception(here, app.phone);
    expect((await signing.read()).next).toBe('birth_year');
    expect(said(await signing.sayRaw({ year: 1990 }))).toEqual([409, 'year_wrong']);
    const opensAt = new Date(w.clock.now().getTime() + 24 * HOUR).toISOString();
    const waiting = { state: 'verified', next: 'waiting', opensAt, token: null };
    expect(await signing.say({ year: 1984 })).toMatchObject(waiting);
    await w.settled();
    expect(push.to(token).map((m) => m.data.event)).toEqual(['new_device']);
    // Asked again, it is the same wait, and nobody is told twice.
    expect(await signing.say({ year: 1984 })).toMatchObject(waiting);
    expect(await signing.read()).toMatchObject(waiting);
    await w.settled();
    expect(push.to(token)).toHaveLength(1);
    expect(
      said(await signing.browser.call('POST', `/patient/sign-in/${signing.id}/identity-claim`)),
    ).toEqual([409, 'conflict']);
    await pass(24);
    const open = await signing.read();
    expect(open).toMatchObject({ next: 'open', opensAt: null });
    expect(open.token).not.toBeNull();
    expect((await signing.app()).accountId).toBe(app.accountId);
    const said_ = await db()
      .select()
      .from(auditEvent)
      .where(
        and(
          eq(auditEvent.targetId, app.accountId),
          eq(auditEvent.event, 'auth.patient_sign_in_waits'),
        ),
      );
    expect(said_).toHaveLength(1);
  });

  it('stays closed when its holder used it that day, or when nobody came for it', async () => {
    const [used, left] = [await holderOf(), await holderOf()];
    const [one, two] = [
      await byReception(here, used.app.phone),
      await byReception(here, left.app.phone),
    ];
    await one.say({ year: 1984 });
    await two.say({ year: 1984 });
    await pass(3);
    ok(await used.app.raw('GET', '/patient/session'));
    expect(await one.read()).toMatchObject({ next: 'stopped', opensAt: null, token: null });
    await pass(22);
    expect(await one.read()).toMatchObject({ next: 'stopped', token: null });
    await pass(24);
    expect(await two.read()).toMatchObject({ state: 'expired', next: null, token: null });
    ok(await left.app.raw('GET', '/patient/session'));
  });

  it('«هذا الرقم جديد لي» takes the number after that day, not before', async () => {
    const { app, token } = await holderOf();
    const signing = await byReception(here, app.phone);
    expect(await signing.say({ newHolder: true })).toMatchObject({ next: 'waiting', token: null });
    await w.settled();
    expect(push.to(token)).toHaveLength(1);
    expect((await accountById(app.accountId))?.phoneE164).toBe(app.phone);
    await pass(24);
    expect((await signing.read()).next).toBe('open');
    const fresh = await signing.app();
    expect(fresh.accountId).not.toBe(app.accountId);
    expect(await fresh.persons()).toEqual([]);
    expect((await accountById(app.accountId))?.phoneE164).toBeNull();
    expect((await app.raw('GET', '/patient/session')).statusCode).toBe(401);
  });

  it('one being deleted waits too, and opens only its way back', async () => {
    const { app } = await holderOf();
    const now = w.clock.now();
    const deletesOn = new Date(now.getTime() + 14 * 24 * HOUR);
    await db()
      .update(patientAccount)
      .set({ deletesOn, deletionAskedAt: now, deletionCommandId: randomUUID() })
      .where(eq(patientAccount.id, app.accountId));
    await db()
      .update(patientSession)
      .set({ endedAt: now })
      .where(eq(patientSession.accountId, app.accountId));
    await pass(1);
    const signing = await byReception(here, app.phone);
    expect(await signing.say({ year: 1984 })).toMatchObject({ next: 'waiting', token: null });
    await pass(24);
    expect(await signing.read()).toMatchObject({
      next: 'restore',
      deletesOn: deletesOn.toISOString(),
    });
  });

  it('waits as well when the same reception compares the paper after three wrong years', async () => {
    const { app } = await holderOf();
    const signing = await byReception(here, app.phone);
    for (let i = 0; i < 3; i += 1) await signing.sayRaw({ year: 1990 });
    const claimId = await claimOf(here, await signing.code('identity-claim'));
    const paper = { commandId: randomUUID(), ...LAILA, birthYear: 1984, idSeen: true };
    const url = `/patients/identity-claims/${claimId}/confirm`;
    ok(await call(w.app, 'POST', url, here.cookie, paper));
    expect(await signing.read()).toMatchObject({ next: 'waiting', token: null });
    await pass(24);
    expect((await signing.read()).next).toBe('open');
    expect((await signing.app()).accountId).toBe(app.accountId);
  });

  it('opens at once when it names nobody and no phone has it, and by the phone’s own message', async () => {
    const empty = await byWhatsApp(w.phone());
    await empty.read();
    ok(await empty.browser.call('DELETE', '/patient/session'));
    const back = await byReception(here, empty.phone);
    expect((await back.read()).next).toBe('open');

    const { app } = await holderOf();
    const signing = await byWhatsApp(app.phone);
    expect((await signing.say({ year: 1984 })).next).toBe('open');
  });
});
