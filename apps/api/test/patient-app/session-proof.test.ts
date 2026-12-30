// The account's own number proven from inside (slice B-02-11; ADR-0069; spec B-02a criterion 18): a
// session that a reception's word opened becomes whole by the phone's own message, on the same device
// and without signing out; nobody else's message, words, device or session does it, and it costs codes
// as a sign-in does.
import { randomUUID } from 'node:crypto';
import { PatientSession, PhoneProof, SessionProof } from '@shifa/contracts';
import { patientAccount, patientSession, phoneProof } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Browser } from '../online-booking/support.ts';
import { writesTo } from '../verification/support.ts';
import {
  byReception,
  byWhatsApp,
  chartAt,
  closeDesks,
  type Desk,
  here,
  holderOf,
  pass,
  push,
  startDesks,
  there,
  w,
} from './signing-in.ts';
import { type App, auditOf, db, ok, said } from './support.ts';

beforeAll(() => startDesks(2028_02_23), 180_000);
afterAll(closeDesks);

const URL = '/patient/session/proof';
/** An account open on a phone that `desk` confirmed. */
async function confirmedAt(desk: Desk, phone = w.phone()): Promise<App> {
  const signing = await byReception(desk, phone);
  expect((await signing.read()).next).toBe('open');
  return signing.app();
}
const started = async (app: App) => PhoneProof.parse(ok(await app.raw('POST', URL)));
const readRaw = (app: App, id: string) => app.raw('GET', `${URL}/${id}`);
const read = async (app: App, id: string) => SessionProof.parse(ok(await readRaw(app, id))).state;
const isBounded = async (app: App) =>
  PatientSession.parse(await app.call('GET', '/patient/session')).inOneClinic;
/** Asks, and the phone's own message proves it. */
async function proven(app: App): Promise<string> {
  const { id, phrase, code } = await started(app);
  await writesTo(w, app.phone, `${phrase} ${code ?? ''}`);
  return id;
}

describe('the account’s own number, proven from inside', () => {
  it('makes the session whole: every clinic’s charts, on the same device', async () => {
    const phone = w.phone();
    await chartAt(here, phone);
    await chartAt(there, phone);
    const app = await confirmedAt(here, phone);
    await app.self();
    expect(await app.found()).toHaveLength(1);
    const { token } = app.browser;
    const { id, phrase, code } = await started(app);
    expect(await read(app, id)).toBe('waiting');
    expect(await isBounded(app)).toBe(true);
    await writesTo(w, phone, `${phrase} ${code ?? ''}`);
    // Nothing is open before its device asks.
    expect(await isBounded(app)).toBe(true);
    // Also twice at the same moment, and again after a lost answer.
    expect(await Promise.all([read(app, id), read(app, id)])).toEqual(['verified', 'verified']);
    expect(await read(app, id)).toBe('verified');
    expect(app.browser.token).toBe(token);
    expect(await isBounded(app)).toBe(false);
    expect(await app.found()).toHaveLength(2);
    const rows = await auditOf(app.accountId, 'auth.patient_session_proven');
    expect(rows.map((r) => r.data)).toEqual([
      { sessionId: expect.any(String) as unknown, clinicId: here.clinic.clinicId },
    ]);
    // There is nothing left to prove.
    expect(said(await app.raw('POST', URL))).toEqual([409, 'conflict']);
  });

  it('tells the other phones, and ends what else a reception had opened', async () => {
    const { app: whole, token } = await holderOf();
    const signing = await byReception(here, whole.phone);
    await signing.say({ year: 1984 });
    await pass(24);
    expect((await signing.read()).next).toBe('open');
    const bounded = await signing.app();
    // Another of the kind, as if a second reception had opened it.
    const other = await byReception(there, whole.phone);
    await other.say({ year: 1984 });
    await pass(24);
    expect((await other.read()).next).toBe('open');
    const second = await other.app();
    const heard = () => push.to(token).filter((m) => m.data.event === 'new_device').length;
    await w.settled();
    const before = heard();
    expect(await read(bounded, await proven(bounded))).toBe('verified');
    await w.settled();
    expect(heard()).toBe(before + 1);
    expect((await second.raw('GET', '/patient/session')).statusCode).toBe(401);
    ok(await whole.raw('GET', '/patient/session'));
  });

  it('refuses whoever waits for the account', async () => {
    const app = await confirmedAt(here);
    await app.self();
    await pass(2);
    const asks = await byReception(there, app.phone);
    expect((await asks.say({ year: 1984 })).next).toBe('waiting');
    expect(await read(app, await proven(app))).toBe('verified');
    expect((await asks.read()).next).toBe('stopped');
  });

  it('only by the number itself, its words and its code, in time', async () => {
    const app = await confirmedAt(here);
    const { id, phrase, code } = await started(app);
    await writesTo(w, w.phone(), `${phrase} ${code ?? ''}`);
    expect(await read(app, id)).toBe('wrong_sender');
    await writesTo(w, app.phone, `أطلب حذف حسابي في شفاء: ${code ?? ''}`);
    await writesTo(w, app.phone, code ?? '');
    expect(await read(app, id)).toBe('wrong_sender');
    expect(await isBounded(app)).toBe(true);
    // Proven, and asked for too late.
    const late = await proven(app);
    w.clock.advanceBy(10 * 60_000);
    expect(await read(app, late)).toBe('expired');
    expect(await isBounded(app)).toBe(true);
  });

  it('is nobody else’s: another device, another account, another purpose', async () => {
    const app = await confirmedAt(here);
    const id = await proven(app);
    const other = await confirmedAt(there);
    expect((await readRaw(other, id)).statusCode).toBe(404);
    // The session alone, without the secret of the device that asked.
    const elsewhere = new Browser(w.app, 'app');
    elsewhere.token = app.browser.token;
    expect((await elsewhere.call('GET', `${URL}/${id}`)).statusCode).toBe(404);
    expect((await new Browser(w.app, 'app').call('GET', `${URL}/${id}`)).statusCode).toBe(401);
    // It opens nothing where a sign-in or a deletion is asked.
    for (const url of ['/patient/sign-in', '/patient/account/deletion/proof']) {
      expect((await app.raw('GET', `${url}/${id}`)).statusCode, url).toBe(404);
    }
    const signing = await byWhatsApp(w.phone());
    expect((await readRaw(app, signing.id)).statusCode).toBe(404);
    expect(await isBounded(app)).toBe(true);
    expect(await read(app, id)).toBe('verified');
  });

  it('opens one session alone: a later one of the same phone asks for its own', async () => {
    const app = await confirmedAt(here);
    const id = await proven(app);
    expect(await read(app, id)).toBe('verified');
    // As if the patient had signed out and come in by the reception again.
    await db()
      .update(patientSession)
      .set({ provenIn: here.clinic.clinicId })
      .where(eq(patientSession.accountId, app.accountId));
    expect((await readRaw(app, id)).statusCode).toBe(404);
    expect(await isBounded(app)).toBe(true);
  });

  it('opens nothing once the number is another account’s, or the session is over', async () => {
    const app = await confirmedAt(here);
    const id = await proven(app);
    await db()
      .update(patientAccount)
      .set({ phoneE164: w.phone() })
      .where(eq(patientAccount.id, app.accountId));
    expect(await read(app, id)).toBe('expired');
    expect(await isBounded(app)).toBe(true);
    const gone = await confirmedAt(here);
    const last = await proven(gone);
    ok(await gone.raw('DELETE', '/patient/session'));
    expect((await readRaw(gone, last)).statusCode).toBe(401);
    const [row] = await db()
      .select({ provenIn: patientSession.provenIn })
      .from(patientSession)
      .where(eq(patientSession.accountId, gone.accountId));
    expect(row?.provenIn).toBe(here.clinic.clinicId);
    const [proof] = await db().select().from(phoneProof).where(eq(phoneProof.id, last));
    expect(proof?.usedAt).toBeNull();
  });

  it('counts with the device’s other codes', async () => {
    const app = await confirmedAt(here);
    // The sign-in took one of the five.
    for (let i = 0; i < 4; i += 1) await started(app);
    expect(said(await app.raw('POST', URL))).toEqual([429, 'rate_limited']);
    expect(await isBounded(app)).toBe(true);
  });

  it('answers nothing but the way back while the account is being deleted', async () => {
    const app = await confirmedAt(here);
    const now = w.clock.now();
    await db()
      .update(patientAccount)
      .set({
        deletionAskedAt: now,
        deletesOn: new Date(now.getTime() + 86_400_000),
        deletionCommandId: randomUUID(),
      })
      .where(eq(patientAccount.id, app.accountId));
    expect(said(await app.raw('POST', URL))).toEqual([409, 'being_deleted']);
  });
});
