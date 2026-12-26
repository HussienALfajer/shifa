// Spec A-11b criteria 2 to 4, 52, 58, 65, 69, 74 (slice A-11b-04): the account on the phone. A sign-in in
// the app, also by the reception and after three wrong years; an account that comes back by an
// identity paper; a new number; the news of a new device; and the deletion's message on the web.
import { randomUUID } from 'node:crypto';
import {
  AccountRecovery,
  AccountRecoveryRead,
  InboxList,
  PatientSession,
  PatientSignIn,
  PhoneChange,
  PhoneClaim,
  PhoneProof,
  ReceptionCode,
  WebDeletion,
} from '@shifa/contracts';
import { auditEvent, patientAccount } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sessionCookie, signIn as staffSignIn } from '../identity/support.ts';
import {
  call,
  linkPlatform,
  type MessagingWorld,
  type Method,
  messagingWorld,
} from '../messaging/support.ts';
import { Browser } from '../online-booking/support.ts';
import { activeMember, type Clinic } from '../team/support.ts';
import { writesTo } from '../verification/support.ts';
import { type FakePush, reachable, startFakePush } from './push.ts';
import { App, attemptsLeft, db, LAILA, ok, said } from './support.ts';

let push: FakePush;
let w: MessagingWorld;
let clinic: Clinic;
let desk: string;
let deskPhone: string;
beforeAll(async () => {
  push = await startFakePush();
  w = await messagingWorld(2028_01_09, push.options);
  await linkPlatform(w);
  clinic = await w.clinic();
  const member = await activeMember(w, clinic, [{ role: 'receptionist', branchId: null }]);
  [desk, deskPhone] = [member.cookie, member.phone];
}, 180_000);
afterAll(async () => {
  await w.close();
  await push.close();
});

const HOUR = 3_600_000;
const phoneOf = () => new Browser(w.app, 'app');
/** Asks with `method url body`, and the phone's own message proves it. */
async function proven(b: Browser, phone: string, url: string, body: Record<string, unknown>) {
  const { id, code, phrase } = PhoneProof.parse(ok(await b.call('POST', url, body)));
  await writesTo(w, phone, `${phrase} ${code ?? ''}`);
  return id;
}
const signInBody = (phone: string) => ({ phone, privacyVersion: 1, client: 'app' });
const signInRead = async (b: Browser, id: string) =>
  PatientSignIn.parse(ok(await b.call('GET', `/patient/sign-in/${id}`)));
const accountOf = async (phone: string) => {
  const [row] = await db().select().from(patientAccount).where(eq(patientAccount.phoneE164, phone));
  if (!row) throw new Error('no account');
  return row;
};
/** Signed in on a new phone; its year is said when it is asked for. */
async function signIn(phone = w.phone(), year?: number): Promise<App> {
  const browser = phoneOf();
  const id = await proven(browser, phone, '/patient/sign-in', signInBody(phone));
  let read = await signInRead(browser, id);
  if (read.next === 'birth_year' && year !== undefined) {
    const said = await browser.call('POST', `/patient/sign-in/${id}/birth-year`, { year });
    read = PatientSignIn.parse(ok(said));
  }
  browser.token = read.token ?? undefined;
  return new App({ accountId: (await accountOf(phone)).id, phone, browser });
}
const deskDo = (method: Method, url: string, body: Record<string, unknown>) =>
  call(w.app, method, url, desk, body);
const findCode = async (code: string) =>
  PhoneClaim.parse(ok(await deskDo('POST', '/patients/phone-claims/find', { code })));
const paper = (id: string, given: string, birthYear: number) =>
  deskDo('POST', `/patients/identity-claims/${id}/confirm`, {
    commandId: randomUUID(),
    ...{ ...LAILA, given },
    birthYear,
    idSeen: true,
  });

describe('signing in (criteria 2, 3, 58)', () => {
  it('gives the token to the phone that asked, again only while its answer may be lost', async () => {
    const phone = w.phone();
    const b = phoneOf();
    const id = await proven(b, phone, '/patient/sign-in', signInBody(phone));
    expect((await phoneOf().call('GET', `/patient/sign-in/${id}`)).statusCode).toBe(404);
    const { next, token } = await signInRead(b, id);
    expect(next).toBe('open');
    expect(token).toMatch(/^[\w-]{40,}$/);
    expect(b.jar.size).toBe(0);
    // The answer was lost: the very same session, and to nobody else.
    expect(await signInRead(b, id)).toMatchObject({ next: 'open', token });
    expect((await phoneOf().call('GET', `/patient/sign-in/${id}`)).statusCode).toBe(404);
    b.token = token ?? undefined;
    expect((await signInRead(b, id)).token).toBeNull();
    const session = PatientSession.parse(ok(await b.call('GET', '/patient/session')));
    expect(session).toMatchObject({ deletesOn: null, family: 0, devices: 1 });
    expect(Date.parse(session.expiresAt) - w.clock.now().getTime()).toBe(90 * 86_400_000);
    // A staff member's cookie opens nothing here, nor this token anything of the clinic.
    expect((await call(w.app, 'GET', '/patient/session', desk)).statusCode).toBe(401);
    for (const url of [`/patients/${randomUUID()}`, '/auth/session', '/settings/patient-app']) {
      expect((await b.call('GET', url)).statusCode, url).toBe(401);
    }
    b.token = undefined;
    w.clock.advanceBy(5 * 60_000);
    expect(await signInRead(b, id)).toMatchObject({ state: 'expired', token: null });
  });

  it('gives no session again once it was signed out', async () => {
    const phone = w.phone();
    const b = phoneOf();
    const id = await proven(b, phone, '/patient/sign-in', signInBody(phone));
    b.token = (await signInRead(b, id)).token ?? undefined;
    ok(await b.call('DELETE', '/patient/session'));
    b.token = undefined;
    expect(await signInRead(b, id)).toMatchObject({ state: 'expired', token: null });
  });

  it('tells the other phones of a new one', async () => {
    const first = await signIn();
    await first.self();
    const token = await reachable(first);
    await signIn(first.phone, 1984);
    await w.settled();
    const { items } = InboxList.parse(await first.call('GET', '/patient/inbox'));
    expect(items).toMatchObject([
      { event: 'new_device', target: { kind: 'devices' }, clinicName: null },
    ]);
    expect(push.to(token).map((m) => m.data)).toEqual([
      { event: 'new_device', messageId: items[0]?.id },
    ]);
  });

  it('where no message arrives the reception confirms the phone, once', async () => {
    const phone = w.phone();
    const b = phoneOf();
    const { id } = PhoneProof.parse(
      ok(await b.call('POST', '/patient/sign-in', { ...signInBody(phone) })),
    );
    const claim = `/patient/sign-in/${id}/claim`;
    expect((await phoneOf().call('POST', claim)).statusCode).toBe(404);
    const { code } = ReceptionCode.parse(ok(await b.call('POST', claim)));
    const found = await findCode(code);
    expect(found).toMatchObject({ kind: 'phone', phone, charts: [] });
    expect((await signInRead(b, id)).next).toBeNull();
    const confirm = `/patients/phone-claims/${found.claimId}/confirm`;
    ok(await deskDo('POST', confirm, { commandId: randomUUID(), personPresent: true }));
    expect((await signInRead(b, id)).next).toBe('open');
    const again = { commandId: randomUUID(), personPresent: true };
    expect(said(await deskDo('POST', confirm, again))).toEqual([409, 'claim_used']);
  });

  it('after three wrong years an identity paper opens it, and nobody is named to the desk', async () => {
    const owner = await signIn();
    await owner.self();
    const b = phoneOf();
    const id = await proven(b, owner.phone, '/patient/sign-in', signInBody(owner.phone));
    const ask = () => b.call('POST', `/patient/sign-in/${id}/identity-claim`);
    expect(said(await ask())).toEqual([409, 'conflict']);
    for (let i = 0; i < 3; i += 1) {
      await b.call('POST', `/patient/sign-in/${id}/birth-year`, { year: 1990 });
    }
    const { code } = ReceptionCode.parse(ok(await ask()));
    const found = await findCode(code);
    expect(found).toMatchObject({ kind: 'identity', phone: null, charts: [] });
    const wrong = await paper(found.claimId, 'هناء', 1984);
    expect(said(wrong)).toEqual([409, 'no_match']);
    expect(attemptsLeft(wrong)).toBe(2);
    expect(wrong.body).not.toContain(LAILA.given);
    expect((await signInRead(b, id)).next).toBe('birth_year');
    ok(await paper(found.claimId, LAILA.given, 1984));
    const read = await signInRead(b, id);
    expect(read.next).toBe('open');
    expect(read.token).not.toBeNull();
    const [audit] = await db()
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.event, 'patient.identity_compared'));
    expect(audit).toMatchObject({ tenantId: clinic.clinicId, data: {} });
  });
});

describe('an account on a lost number (criteria 3, 74)', () => {
  const askFor = (app: App, oldPhone: string) =>
    app.raw('POST', '/patient/account/recovery', { oldPhone });
  const recovery = async (app: App, id: string) =>
    AccountRecoveryRead.parse(await app.call('GET', `/patient/account/recovery/${id}`));
  const agreed = async (code: string) =>
    ok(await paper((await findCode(code)).claimId, LAILA.given, 1984));
  /** Hours pass here, and nobody of the reception stays signed in so long. */
  const freshDesk = async () => {
    desk = sessionCookie(await staffSignIn(w.app, deskPhone));
  };

  it('comes back to the new number by an identity paper', async () => {
    const old = await signIn();
    const me = await old.self();
    // Its number went to somebody new, so nobody can have it on a phone.
    const next = phoneOf();
    const taken = await proven(next, old.phone, '/patient/sign-in', signInBody(old.phone));
    ok(await next.call('POST', `/patient/sign-in/${taken}/birth-year`, { newHolder: true }));
    const app = await signIn();
    const { id, code } = AccountRecovery.parse(ok(await askFor(app, old.phone)));
    expect(await recovery(app, id)).toMatchObject({ state: 'waiting', token: null });
    await agreed(code);
    const done = await recovery(app, id);
    expect(done).toMatchObject({ state: 'done', opensAt: null });
    // The session that asked went with its empty account.
    expect((await app.raw('GET', '/patient/session')).statusCode).toBe(401);
    app.browser.token = done.token ?? undefined;
    expect((await app.persons()).map((p) => p.id)).toEqual([me.id]);
    expect((await accountOf(app.phone)).id).toBe(old.accountId);
  });

  it('one still open on a phone is told there, waits a day, and opens if nobody used it', async () => {
    const old = await signIn();
    await old.self();
    const token = await reachable(old);
    w.clock.advanceBy(2 * HOUR);
    await freshDesk();
    const app = await signIn();
    const { id, code } = AccountRecovery.parse(ok(await askFor(app, old.phone)));
    await agreed(code);
    const opensAt = new Date(w.clock.now().getTime() + 24 * HOUR).toISOString();
    expect(await recovery(app, id)).toMatchObject({ state: 'waiting', opensAt, token: null });
    await w.settled();
    expect(push.to(token).map((m) => m.data.event)).toEqual(['opening_asked']);
    w.clock.advanceBy(24 * HOUR);
    expect((await recovery(app, id)).state).toBe('done');
    expect((await old.raw('GET', '/patient/session')).statusCode).toBe(401);
    expect((await accountOf(app.phone)).id).toBe(old.accountId);
    await freshDesk();
  });

  it('waits as well when no phone has it open: its number is still its holder’s', async () => {
    const old = await signIn();
    await old.self();
    await old.call('DELETE', '/patient/session');
    const app = await signIn();
    const { id, code } = AccountRecovery.parse(ok(await askFor(app, old.phone)));
    await agreed(code);
    const opensAt = new Date(w.clock.now().getTime() + 24 * HOUR).toISOString();
    expect(await recovery(app, id)).toMatchObject({ state: 'waiting', opensAt, token: null });
    // A sign-in by the number’s own message is its holder’s, and refuses the other.
    await signIn(old.phone, 1984);
    expect(await recovery(app, id)).toMatchObject({ state: 'stopped', token: null });
  });

  it('and stays with its holder when they use it that day, or when nobody comes for it', async () => {
    const [old, left] = [await signIn(), await signIn()];
    await old.self();
    await left.self();
    w.clock.advanceBy(2 * HOUR);
    await freshDesk();
    const [app, late] = [await signIn(), await signIn()];
    const one = AccountRecovery.parse(ok(await askFor(app, old.phone)));
    const two = AccountRecovery.parse(ok(await askFor(late, left.phone)));
    await agreed(one.code);
    await agreed(two.code);
    w.clock.advanceBy(3 * HOUR);
    ok(await old.raw('GET', '/patient/session'));
    expect(await recovery(app, one.id)).toMatchObject({ state: 'stopped', token: null });
    w.clock.advanceBy(46 * HOUR);
    expect((await recovery(late, two.id)).state).toBe('expired');
    expect((await accountOf(left.phone)).id).toBe(left.accountId);
    ok(await old.raw('GET', '/patient/session'));
    await freshDesk();
  });

  it('says nothing of a number nobody has, and never drops who is named', async () => {
    const app = await signIn();
    const nobody = w.phone();
    const { code } = AccountRecovery.parse(ok(await askFor(app, nobody)));
    const { claimId } = await findCode(code);
    for (const left of [2, 1]) {
      expect(attemptsLeft(await paper(claimId, LAILA.given, 1984))).toBe(left);
    }
    await paper(claimId, LAILA.given, 1984);
    expect(said(await askFor(app, nobody))).toEqual([409, 'claim_stopped']);
    const named = await signIn();
    await named.self();
    expect(said(await askFor(named, w.phone()))).toEqual([409, 'account_in_use']);
  });
});

describe('a new number (criterion 4)', () => {
  const changeOf = async (app: App, id: string) =>
    PhoneChange.parse(await app.call('GET', `/patient/phone-change/${id}`));

  it('moves the account once the new phone wrote the words of a change', async () => {
    const app = await signIn();
    const tablet = await signIn(app.phone);
    const token = await reachable(tablet);
    const next = w.phone();
    const same = await app.raw('POST', '/patient/phone-change', { phone: app.phone });
    expect(same.statusCode).toBe(400);
    const proof = PhoneProof.parse(
      ok(await app.raw('POST', '/patient/phone-change', { phone: next })),
    );
    const signing = PhoneProof.parse(
      ok(await phoneOf().call('POST', '/patient/sign-in', signInBody(w.phone()))),
    );
    // Nobody is talked into it by the words of a sign-in.
    expect(proof.phrase).not.toBe(signing.phrase);
    await writesTo(w, next, `${signing.phrase} ${proof.code ?? ''}`);
    expect(await changeOf(app, proof.id)).toMatchObject({ moved: false });
    await writesTo(w, next, `${proof.phrase} ${proof.code ?? ''}`);
    expect(await changeOf(app, proof.id)).toMatchObject({ moved: true });
    expect((await accountOf(next)).id).toBe(app.accountId);
    ok(await app.raw('GET', '/patient/session'));
    // Its other phones hear of it.
    await w.settled();
    expect(push.to(token).map((m) => m.data.event)).toEqual(['new_device']);
  });

  it('says that another account has it only after the proof, and takes it when told to', async () => {
    const other = await signIn();
    const app = await signIn();
    const id = await proven(app.browser, other.phone, '/patient/phone-change', {
      phone: other.phone,
    });
    const read = () => app.raw('GET', `/patient/phone-change/${id}`);
    expect(said(await read())).toEqual([409, 'phone_in_use']);
    const take = { commandId: randomUUID() };
    const url = `/patient/phone-change/${id}/take`;
    expect(PhoneChange.parse(await app.call('POST', url, take)).moved).toBe(true);
    expect(PhoneChange.parse(await app.call('POST', url, take)).moved).toBe(true);
    expect((await other.raw('GET', '/patient/session')).statusCode).toBe(401);
    const [lost] = await db()
      .select()
      .from(patientAccount)
      .where(eq(patientAccount.id, other.accountId));
    expect(lost?.phoneE164).toBeNull();
  });
});

describe('the deletion’s own message on the web (criteria 52, 69)', () => {
  it('is proven by its own words, also after a code of the reception was made', async () => {
    const owner = await signIn();
    const page = new Browser(w.app);
    const start = { phone: owner.phone };
    const { id, phrase, code } = PhoneProof.parse(
      ok(await page.call('POST', '/public/account-deletion', start)),
    );
    const read = async (b = page) =>
      WebDeletion.parse(ok(await b.call('GET', `/public/account-deletion/${id}`)));
    expect(await read()).toMatchObject({ state: 'waiting', next: null, plan: null });
    ok(await page.call('POST', `/public/account-deletion/${id}/claim`));
    const elsewhere = new Browser(w.app);
    const strange = await elsewhere.call('GET', `/public/account-deletion/${id}`);
    expect(strange.statusCode).toBe(404);
    await writesTo(w, owner.phone, `${phrase} ${code ?? ''}`);
    // It names nobody, so there is no year to ask.
    expect(await read()).toMatchObject({
      state: 'verified',
      next: 'confirm',
      plan: { upcoming: 0, cancellable: 0, days: 14, inOneClinic: false },
    });
    // It opens no session.
    expect((await page.call('GET', '/patient/session')).statusCode).toBe(401);
  });
});
