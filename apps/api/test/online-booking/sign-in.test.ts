// A patient's sign-in (spec A-11a criteria 18, 19, 29, 32, 65; slice A-11a-04): the phone proven by a
// message from it, the session on its own device only, the birth year before an account that names
// anyone opens on a new one, and a number that has a new holder.
import { randomUUID } from 'node:crypto';
import { PatientSession, PatientSignIn, PhoneProof } from '@shifa/contracts';
import { patientAccount, patientConsent, patientPerson, patientSession } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PATIENT_COOKIE } from '../../src/modules/patient-account/index.ts';
import { HOUR, linkPlatform, type MessagingWorld, messagingWorld } from '../messaging/support.ts';
import { writesTo } from '../verification/support.ts';
import { Browser, ok, said } from './support.ts';

let w: MessagingWorld;
beforeAll(async () => {
  w = await messagingWorld(1108);
  await linkPlatform(w);
});
afterAll(() => w.close());

const db = () => superuserDb(workerDatabaseName());
const browser = () => new Browser(w.app);
const start = (b: Browser, phone: string, extra: Record<string, unknown> = {}) =>
  b.call('POST', '/patient/sign-in', { phone, privacyVersion: 1, ...extra });
const read = async (b: Browser, id: string) =>
  PatientSignIn.parse(ok(await b.call('GET', `/patient/sign-in/${id}`)));
const yearOf = (b: Browser, id: string, body: Record<string, unknown>) =>
  b.call('POST', `/patient/sign-in/${id}/birth-year`, body);
const sessionOf = async (b: Browser) =>
  PatientSession.parse(ok(await b.call('GET', '/patient/session')));

/** Started by `b`, and proven by the phone's own message. */
async function proven(b: Browser, phone: string): Promise<string> {
  const { id, code, phrase } = PhoneProof.parse(ok(await start(b, phone)));
  await writesTo(w, phone, `${phrase} ${code ?? ''}`);
  return id;
}
const accountOf = async (phone: string) => {
  const [row] = await db().select().from(patientAccount).where(eq(patientAccount.phoneE164, phone));
  return row;
};
const names = async (accountId: string, relation: 'self' | 'child', birthDate: string) => {
  await db().insert(patientPerson).values({
    id: randomUUID(),
    accountId,
    givenName: 'ليلى',
    familyName: 'التجريبي',
    sex: 'female',
    birthDate,
    birthDateEstimated: false,
    relation,
  });
};

describe('a first sign-in (criteria 18, 19)', () => {
  it('opens on the device that asked, once the phone wrote, and on no other', async () => {
    const [b, thief] = [browser(), browser()];
    const phone = w.phone();
    const { id, code, phrase } = PhoneProof.parse(ok(await start(b, phone)));
    expect(await read(b, id)).toMatchObject({ state: 'waiting', next: null, hold: null });
    expect(await accountOf(phone)).toBeUndefined();
    // Another phone's message with this code proves nothing.
    await writesTo(w, w.phone(), `${phrase} ${code ?? ''}`);
    expect((await read(b, id)).next).toBeNull();
    const again = await proven(b, phone);
    expect((await thief.call('GET', `/patient/sign-in/${again}`)).statusCode).toBe(404);
    expect(await read(b, again)).toMatchObject({ state: 'verified', next: 'open' });
    expect(b.jar.has(PATIENT_COOKIE)).toBe(true);
    const session = await sessionOf(b);
    expect(session).toMatchObject({ persons: [], consentVersion: 1, currentVersion: 1 });
    expect(session.phoneMasked).not.toContain(phone.slice(4, 9));
    expect(await db().$count(patientConsent)).toBe(1);
    // The proof was used: it stays open here, and opens nothing where its cookie was carried.
    expect((await read(b, again)).next).toBe('open');
    const proofOnly = browser();
    for (const [name, value] of b.jar) if (name !== PATIENT_COOKIE) proofOnly.jar.set(name, value);
    expect(await read(proofOnly, again)).toMatchObject({ state: 'expired', next: null });
    expect(proofOnly.jar.has(PATIENT_COOKIE)).toBe(false);
  });

  it('is asked again after thirty days without use, and left at once on sign-out', async () => {
    const b = browser();
    const phone = w.phone();
    await read(b, await proven(b, phone));
    const kept = new Map(b.jar);
    ok(await b.call('DELETE', '/patient/session'));
    expect(b.jar.has(PATIENT_COOKIE)).toBe(false);
    for (const [name, value] of kept) b.jar.set(name, value);
    expect((await b.call('GET', '/patient/session')).statusCode).toBe(401);

    const other = browser();
    await read(other, await proven(other, w.phone()));
    const now = w.clock.now().getTime();
    await db()
      .update(patientSession)
      .set({ createdAt: new Date(now - 31 * 24 * HOUR), expiresAt: new Date(now - 1) });
    expect((await other.call('GET', '/patient/session')).statusCode).toBe(401);
  });

  it('to a second account in one browser ends the first one’s session there, and only that', async () => {
    const [first, second] = [w.phone(), w.phone()];
    const [b, elsewhere] = [browser(), browser()];
    await read(b, await proven(b, first));
    await read(elsewhere, await proven(elsewhere, first));
    const replaced = browser();
    for (const [name, value] of b.jar) replaced.jar.set(name, value);
    // Asking, and the proof itself, end nothing: the cookie still stands.
    const id = await proven(b, second);
    ok(await replaced.call('GET', '/patient/session'));
    expect((await read(b, id)).next).toBe('open');
    ok(await b.call('GET', '/patient/session'));
    expect((await replaced.call('GET', '/patient/session')).statusCode).toBe(401);
    // The first account's other browser stays signed in.
    ok(await elsewhere.call('GET', '/patient/session'));
    // The same account again in this browser: its sessions are left as they are.
    const kept = browser();
    for (const [name, value] of b.jar) kept.jar.set(name, value);
    await read(b, await proven(b, second));
    ok(await kept.call('GET', '/patient/session'));
  });

  it('refuses what is no phone and an old privacy text, and says nothing of the number', async () => {
    const b = browser();
    expect((await start(b, '123')).statusCode).toBe(400);
    const old = await start(b, w.phone(), { privacyVersion: 2 });
    expect(said(old)).toEqual([409, 'privacy_changed']);
    const known = w.phone();
    const one = browser();
    await read(one, await proven(one, known));
    const [a, c] = [await start(browser(), known), await start(browser(), w.phone())];
    const shape = (r: typeof a) => Object.keys(r.json<object>()).sort();
    expect([a.statusCode, shape(a)]).toEqual([c.statusCode, shape(c)]);
  });

  it('a stranger cannot use up another phone’s tries', async () => {
    const phone = w.phone();
    const stranger = browser();
    let last = 0;
    for (let i = 0; i < 25 && last !== 429; i += 1)
      last = (await start(stranger, phone)).statusCode;
    expect(last).toBe(429);
    const own = browser();
    const id = await proven(own, phone);
    expect((await read(own, id)).next).toBe('open');
  });
});

describe('an account that names someone (criteria 29, 32, 65)', () => {
  it('asks the holder’s year on a new device, three times', async () => {
    const phone = w.phone();
    const first = browser();
    await read(first, await proven(first, phone));
    const account = await accountOf(phone);
    if (!account) throw new Error('no account');
    await names(account.id, 'child', '2015-05-05');
    await names(account.id, 'self', '1984-05-05');

    const b = browser();
    const id = await proven(b, phone);
    const asked = await read(b, id);
    expect(asked).toMatchObject({ next: 'birth_year', birthYearOf: 'holder', attemptsLeft: 3 });
    // No name before the answer.
    expect(JSON.stringify(asked)).not.toContain('ليلى');
    expect((await b.call('GET', '/patient/session')).statusCode).toBe(401);
    const wrong = await yearOf(b, id, { year: 2015 });
    expect(said(wrong)).toEqual([409, 'year_wrong']);
    expect(wrong.json<{ error: { attemptsLeft: number } }>().error.attemptsLeft).toBe(2);
    expect(PatientSignIn.parse(ok(await yearOf(b, id, { year: 1984 }))).next).toBe('open');
    expect((await sessionOf(b)).persons).toHaveLength(2);

    // The tries are the account's, whatever device asks; the right one after them opens nothing.
    const c = browser();
    const third = await proven(c, phone);
    for (const left of [2, 1, 0]) {
      const res = await yearOf(c, third, { year: 1990 });
      expect(res.json<{ error: { attemptsLeft: number } }>().error.attemptsLeft).toBe(left);
    }
    expect(said(await yearOf(c, third, { year: 1984 }))).toEqual([409, 'year_wrong']);
    // Who was in stays in.
    expect((await sessionOf(first)).persons).toHaveLength(2);
  });

  it('anyone of the family’s when it has no holder', async () => {
    const phone = w.phone();
    const first = browser();
    await read(first, await proven(first, phone));
    const account = await accountOf(phone);
    if (!account) throw new Error('no account');
    await names(account.id, 'child', '2015-05-05');
    const b = browser();
    const id = await proven(b, phone);
    expect(await read(b, id)).toMatchObject({ birthYearOf: 'family' });
    expect(PatientSignIn.parse(ok(await yearOf(b, id, { year: 2015 }))).next).toBe('open');
  });

  it('«هذا الرقم جديد لي»: an empty account, and the old one is out everywhere', async () => {
    const phone = w.phone();
    const old = browser();
    await read(old, await proven(old, phone));
    const before = await accountOf(phone);
    if (!before) throw new Error('no account');
    await names(before.id, 'self', '1984-05-05');
    const b = browser();
    const id = await proven(b, phone);
    expect(PatientSignIn.parse(ok(await yearOf(b, id, { newHolder: true }))).next).toBe('open');
    expect((await sessionOf(b)).persons).toEqual([]);
    expect((await old.call('GET', '/patient/session')).statusCode).toBe(401);
    const after = await accountOf(phone);
    expect(after?.id).not.toBe(before.id);
    // What the number has booked stays in its limits.
    expect(after?.earlierIds).toEqual([before.id]);
    expect((await yearOf(b, id, { newHolder: true })).statusCode).toBe(410);
  });
});
