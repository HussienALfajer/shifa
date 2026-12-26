// A phone that a reception confirmed (spec A-09 criteria 28, 44; spec A-11b criteria 1, 3, 8; ADR-0069):
// it serves the charts of the clinic that saw the person and no other's, and alone it opens no account
// that is there already nor takes its number: that account's phones are told, and it waits a day. The
// phone's own message proves it everywhere, as before.
import { createHmac, randomUUID } from 'node:crypto';
import {
  AccountRecovery,
  AccountRecoveryRead,
  InboxList,
  PatientSignIn,
  PhoneClaim,
  PhoneProof,
  ReceptionCode,
} from '@shifa/contracts';
import { patientAccount, patientSession, patientSignIn } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ChartHashKey } from '../../src/modules/identity/index.ts';
import { sessionCookie, signIn as staffSignIn } from '../identity/support.ts';
import { call, linkPlatform, type MessagingWorld, messagingWorld } from '../messaging/support.ts';
import { Browser } from '../online-booking/support.ts';
import { registered } from '../patients/support.ts';
import { activeMember, type Clinic } from '../team/support.ts';
import { writesTo } from '../verification/support.ts';
import { type FakePush, reachable, startFakePush } from './push.ts';
import { App, auditOf, db, LAILA, linkRows, ok, said, type Who } from './support.ts';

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
    // Not a new device: one that asks, and until when it can be refused.
    const [told] = push.to(token);
    expect(told?.data.event).toBe('opening_asked');
    app.browser.isByItself = true;
    const lines = InboxList.parse(await app.call('GET', '/patient/inbox')).items;
    expect(lines.filter((l) => l.id === told?.data.messageId)).toMatchObject([
      { event: 'opening_asked', subject: { startsAt: opensAt }, target: null, clinicName: null },
    ]);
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
    // Both rows lead to the member's word: the clinic, and the claim that has who gave it.
    const [row] = await db()
      .select()
      .from(patientSignIn)
      .where(eq(patientSignIn.proofId, signing.id));
    const by = { clinicId: here.clinic.clinicId, claimId: row?.claimId };
    expect(by.claimId).toEqual(expect.any(String));
    const written = await auditOf(app.accountId, 'auth.patient_sign');
    expect(written.map((e) => [e.event, e.data])).toEqual([
      ['auth.patient_signed_in', { newAccount: true, clinicId: null, claimId: null }],
      ['auth.patient_sign_in_waits', { as: 'holder', state: 'waiting', ...by }],
      ['auth.patient_signed_in', { newAccount: false, ...by }],
    ]);
  });

  it('what the app does by itself refuses nobody, a use of its holder does', async () => {
    const [idle, used] = [await holderOf(), await holderOf()];
    const [one, two] = [
      await byReception(here, idle.app.phone),
      await byReception(here, used.app.phone),
    ];
    await one.say({ year: 1984 });
    await two.say({ year: 1984 });
    await w.settled();
    // As the push wakes both phones: the receipt, the line it is about, and who it is of.
    for (const { app, token } of [idle, used]) {
      app.browser.isByItself = true;
      const messageIds = push.to(token).map((m) => m.data.messageId);
      ok(await app.raw('POST', '/patient/devices/receipts', { messageIds }));
      ok(await app.raw('GET', '/patient/inbox'));
      ok(await app.raw('GET', '/patient/persons'));
      app.browser.isByItself = false;
    }
    expect((await one.read()).next).toBe('waiting');
    expect((await two.read()).next).toBe('waiting');
    // Minutes after it was told, though a use is written once an hour otherwise.
    ok(await used.app.raw('GET', '/patient/home'));
    expect((await two.read()).next).toBe('stopped');
    await pass(24);
    expect((await one.read()).next).toBe('open');
    expect((await two.read()).next).toBe('stopped');
  });

  it('refused once, a reception’s word opens nothing for four weeks, and tells nobody', async () => {
    const { app, token } = await holderOf();
    const first = await byReception(here, app.phone);
    await first.say({ year: 1984 });
    await pass(1);
    ok(await app.raw('GET', '/patient/home'));
    expect((await first.read()).next).toBe('stopped');
    await w.settled();
    const told = push.to(token).length;

    await pass(2);
    const again = await byReception(there, app.phone);
    expect(await again.say({ year: 1984 })).toMatchObject({ next: 'stopped', opensAt: null });
    expect(await again.read()).toMatchObject({ next: 'stopped', token: null });
    await w.settled();
    expect(push.to(token)).toHaveLength(told);
    await pass(27 * 24);
    const late = await byReception(there, app.phone);
    expect((await late.say({ year: 1984 })).next).toBe('stopped');
    await pass(24);
    const free = await byReception(there, app.phone);
    expect((await free.say({ year: 1984 })).next).toBe('waiting');
    // The number's own message is its holder's, whatever was refused.
    const own = await byWhatsApp(app.phone);
    expect((await own.say({ year: 1984 })).next).toBe('open');
    expect((await free.read()).next).toBe('stopped');
  });

  it('a browser keeps the secret of its proof as long as it can wait', async () => {
    const b = new Browser(w.app);
    const res = await b.call('POST', '/patient/sign-in', { phone: w.phone(), privacyVersion: 1 });
    const [line = ''] = [res.headers['set-cookie'] ?? []].flat();
    const age = Number(/Max-Age=(\d+)/.exec(line)?.[1]);
    expect(age * 1000).toBeGreaterThanOrEqual(2 * 24 * HOUR);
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

describe('an account that comes back by an identity paper (A-11b criteria 3, 74; OD-296)', () => {
  it('opens the files of the clinic that read it, and no other’s until that one agrees', async () => {
    const { app } = await holderOf();
    const [mine, theirs] = [await chartAt(here, app.phone), await chartAt(there, app.phone)];
    const [me] = await app.persons();
    for (const chart of await app.found()) await app.link(chart, me?.id ?? '', 1984);
    await pass(2);

    const signing = await byWhatsApp(w.phone());
    await signing.read();
    const fresh = await signing.app();
    const asked = { oldPhone: app.phone };
    const { id, code } = AccountRecovery.parse(
      await fresh.call('POST', '/patient/account/recovery', asked),
    );
    const claimId = await claimOf(here, code);
    const paper = { commandId: randomUUID(), ...LAILA, birthYear: 1984, idSeen: true };
    ok(
      await call(w.app, 'POST', `/patients/identity-claims/${claimId}/confirm`, here.cookie, paper),
    );
    const read = async () =>
      AccountRecoveryRead.parse(await fresh.call('GET', `/patient/account/recovery/${id}`));
    expect((await read()).state).toBe('waiting');
    expect((await linkRows(theirs.id))[0]).toMatchObject({ access: 'file' });
    await pass(24);
    const done = await read();
    expect(done.state).toBe('done');
    fresh.browser.token = done.token ?? undefined;
    const filesOf = async (of: App) =>
      new Map((await of.persons())[0]?.links.map((l) => [l.clinic.id, l.file]));
    const expected = [
      [here.clinic.clinicId, 'open'],
      [there.clinic.clinicId, 'closed'],
    ];
    expect([...(await filesOf(fresh))].sort()).toEqual(expected.sort());
    expect((await linkRows(mine.id))[0]).toMatchObject({ access: 'file', fileClosedAt: null });
    expect((await auditOf(theirs.id, 'patient.app_')).at(-1)?.data).toMatchObject({
      because: 'recovered',
    });

    // The new number's own message is no word of that clinic: it stays closed.
    const again = await byWhatsApp(fresh.phone);
    expect((await again.say({ year: 1984 })).next).toBe('open');
    expect((await filesOf(await again.app())).get(there.clinic.clinicId)).toBe('closed');
  });
});
