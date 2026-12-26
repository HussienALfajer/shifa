// Spec A-11b criteria 6, 51, 52, 69, 71 (slice A-11b-04): deleting an account in the app and on the web. No
// number of the platform is linked here, so every phone is proven at the reception; the message has its
// own test in account.test.ts. After fourteen days nothing that names the account is left but what the
// clinic keeps of its own.
import { randomUUID } from 'node:crypto';
import {
  AccountDeletion,
  ConsentCode,
  DeletionPlan,
  PatientSession,
  PatientSignIn,
  PhoneClaim,
  PhoneProof,
  ReceptionCode,
  WebDeletion,
} from '@shifa/contracts';
import {
  appointment,
  chartLink,
  chartLinkAttempt,
  healthSharing,
  onlineBooking,
  patient,
  patientAccount,
  patientPerson,
  phoneProof,
} from '@shifa/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountEraser } from '../../src/modules/patient-app/account-eraser.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import {
  Browser,
  booked,
  bookedFor,
  mineOf,
  NEXT_DAY,
  type OnlineWorld,
  onlineWorld,
  sameAs,
  slot,
  tryBook,
} from '../online-booking/support.ts';
import { online, post } from '../public-page/support.ts';
import {
  type App,
  type AppWorld,
  attemptsLeft,
  auditOf,
  db,
  LAILA,
  linkRows,
  ok,
  said,
  withApps,
  withOwnChart,
} from './support.ts';

let w: OnlineWorld & AppWorld;
beforeAll(async () => {
  w = withApps(await onlineWorld(2028_01_10));
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
});

const DAY_MS = 86_400_000;
const OWN = '/patient/account/deletion';
const WEB = '/public/account-deletion';

const findCode = async (code: string) =>
  PhoneClaim.parse(ok(await post(w.app, '/patients/phone-claims/find', { code }, w.desk.cookie)));
/** The phone proven at the reception for `start`; the proof's id. */
async function provenAtDesk(b: Browser, start: string, body: Record<string, unknown> = {}) {
  const asked = await b.call('POST', start, { ...body, way: 'reception' });
  const { id } = PhoneProof.parse(ok(asked));
  const at = `${start}/${id}/claim`;
  const { code } = ReceptionCode.parse(ok(await b.call('POST', at)));
  const { claimId } = await findCode(code);
  const present = { commandId: randomUUID(), personPresent: true };
  ok(await post(w.app, `/patients/phone-claims/${claimId}/confirm`, present, w.desk.cookie));
  return id;
}
const askRaw = (app: App, proofId: string, appointments = 'keep', commandId = randomUUID()) =>
  app.raw('POST', OWN, { commandId, proofId, appointments });
const ended = async (...of: Parameters<typeof askRaw>) =>
  AccountDeletion.parse(ok(await askRaw(...of)));
async function deleted(app: App, appointments = 'keep') {
  return ended(app, await provenAtDesk(app.browser, `${OWN}/proof`), appointments);
}
/**
 * As if the phone had sent the code itself: a reception alone opens an account that is there, or deletes
 * it on the web, a day later (reception-proof.test.ts, deletion-wait.test.ts). After the first read,
 * which notes the reception on the proof.
 */
async function bySelf(proofId: string): Promise<void> {
  await db().update(phoneProof).set({ provenIn: null }).where(eq(phoneProof.id, proofId));
}
/** Signs in again on another phone, as far as `next`. */
async function again(phone: string, year: number) {
  const app = await newPhone(phone);
  const url = `/patient/sign-in/${app.id}`;
  const first = PatientSignIn.parse(ok(await app.browser.call('GET', url)));
  expect(first.next).toBe('birth_year');
  await bySelf(app.id);
  const read = PatientSignIn.parse(
    ok(await app.browser.call('POST', `${url}/birth-year`, { year })),
  );
  app.browser.token = read.token ?? undefined;
  return { read, browser: app.browser };
}
async function newPhone(phone: string) {
  const browser = new Browser(w.app, 'app');
  const body = { phone, privacyVersion: 1, client: 'app' };
  return { browser, id: await provenAtDesk(browser, '/patient/sign-in', body) };
}
const restoreRaw = (b: Browser) =>
  b.call('POST', '/patient/account/restore', { commandId: randomUUID() });
const deletesOnOf = async ({ accountId }: Pick<App, 'accountId'>) => {
  const [row] = await db().select().from(patientAccount).where(eq(patientAccount.id, accountId));
  return row?.deletesOn?.toISOString() ?? null;
};

describe('in the app (criteria 6, 51)', () => {
  it('needs the number proven again, for this alone and once', async () => {
    const app = await w.phoneApp();
    await app.self();
    expect(said(await askRaw(app, randomUUID()))).toEqual([409, 'proof_needed']);
    // A proof of a sign-in deletes nothing, nor one of another account, nor one still waiting.
    const signing = await newPhone(app.phone);
    app.browser.token ??= '';
    expect(said(await askRaw(app, signing.id))).toEqual([409, 'proof_needed']);
    const other = await w.phoneApp();
    const theirs = await provenAtDesk(other.browser, `${OWN}/proof`);
    expect(said(await askRaw(app, theirs))).toEqual([409, 'proof_needed']);
    const waiting = PhoneProof.parse(
      ok(await app.raw('POST', `${OWN}/proof`, { way: 'reception' })),
    );
    expect(said(await askRaw(app, waiting.id))).toEqual([409, 'proof_needed']);
    // No message leaves here: the page says so, and offers the reception.
    expect((await app.raw('POST', `${OWN}/proof`, {})).statusCode).toBe(503);
    expect(await deletesOnOf(app)).toBeNull();
  });

  it('counts what is ahead, cancels what may be, closes at once and comes back', async () => {
    const app = await w.phoneApp();
    const second = await w.phoneApp(app.phone);
    // One is booked past the deadline it was promised, so it stays the clinic's to cancel.
    await online(w, w.dentist, { deadlineHours: 72 });
    const first = await booked(w, app, slot('09:00', NEXT_DAY));
    await online(w, w.dentist, { deadlineHours: 2 });
    const later = await booked(w, app, slot('11:00', addDays(NEXT_DAY, 1)), sameAs(first));
    await bookedFor(w, app, slot('12:00', NEXT_DAY), 3);
    const plan = DeletionPlan.parse(await app.call('GET', OWN));
    expect(plan).toEqual({ upcoming: 3, cancellable: 2, days: 14, inOneClinic: false });

    const proofId = await provenAtDesk(app.browser, `${OWN}/proof`);
    const commandId = randomUUID();
    const done = await ended(app, proofId, 'cancel', commandId);
    const deletesOn = new Date(w.clock.now().getTime() + 14 * DAY_MS).toISOString();
    expect(done).toEqual({ deletesOn, cancelled: 2, kept: 1 });
    // Every phone is signed out.
    for (const phone of [app, second]) {
      expect((await phone.raw('GET', '/patient/session')).statusCode).toBe(401);
    }
    const rows = await db()
      .select({ status: appointment.status })
      .from(appointment)
      .innerJoin(onlineBooking, eq(onlineBooking.appointmentId, appointment.id))
      .where(eq(onlineBooking.accountId, app.accountId));
    expect(rows.map((r) => r.status).sort()).toEqual(['booked', 'cancelled', 'cancelled']);
    expect((await auditOf(app.accountId, 'auth.patient_deletion_asked')).length).toBe(1);

    // A new sign-in opens nothing but the way back.
    const { read, browser } = await again(app.phone, 1980);
    expect(read.next).toBe('restore');
    const session = PatientSession.parse(ok(await browser.call('GET', '/patient/session')));
    expect(session.deletesOn).toBe(deletesOn);
    for (const url of ['/patient/home', '/patient/persons', '/patient/appointments', OWN]) {
      expect(said(await browser.call('GET', url))).toEqual([409, 'being_deleted']);
    }
    const back = { accountId: app.accountId, phone: app.phone, browser };
    const booking = await tryBook(w, back, slot('10:00', NEXT_DAY));
    expect(said(booking)).toEqual([409, 'being_deleted']);
    const kept = PatientSession.parse(ok(await restoreRaw(browser)));
    expect(kept.deletesOn).toBeNull();
    ok(await restoreRaw(browser));
    expect(await mineOf(back, later.id)).toMatchObject({ state: 'cancelled' });
    expect((await auditOf(app.accountId, 'auth.patient_restored')).length).toBe(1);
  });

  it('asked twice, it goes on the day of the first', async () => {
    const app = await w.phoneApp();
    const { deletesOn } = await deleted(app);
    w.clock.advanceBy(5 * 60_000);
    const page = new Browser(w.app);
    const id = await provenAtDesk(page, WEB, { phone: app.phone });
    const read = WebDeletion.parse(ok(await page.call('GET', `${WEB}/${id}`)));
    expect(read).toMatchObject({ next: 'done', deletion: { deletesOn } });
    const body = { commandId: randomUUID(), appointments: 'keep' };
    const twice = WebDeletion.parse(ok(await page.call('POST', `${WEB}/${id}/confirm`, body)));
    expect(twice.deletion?.deletesOn).toBe(deletesOn);
    expect(await deletesOnOf(app)).toBe(deletesOn);
  });
});

describe('on the web (criteria 52, 69, 74)', () => {
  const page = () => new Browser(w.app);
  const readOf = async (b: Browser, id: string) =>
    WebDeletion.parse(ok(await b.call('GET', `${WEB}/${id}`)));
  const yearRaw = (b: Browser, id: string, year: number) =>
    b.call('POST', `${WEB}/${id}/birth-year`, { year });
  const confirmRaw = (b: Browser, id: string, commandId = randomUUID(), appointments = 'keep') =>
    b.call('POST', `${WEB}/${id}/confirm`, { commandId, appointments });

  it('closes the account after the number and the year, and says so again', async () => {
    const { app } = await withOwnChart(w);
    const b = page();
    const id = await provenAtDesk(b, WEB, { phone: app.phone });
    expect(await readOf(b, id)).toMatchObject({
      state: 'verified',
      next: 'birth_year',
      birthYearOf: 'holder',
      attemptsLeft: 3,
      plan: null,
    });
    await bySelf(id);
    expect(said(await confirmRaw(b, id))).toEqual([409, 'proof_needed']);
    expect(attemptsLeft(await yearRaw(b, id, 1950))).toBe(2);
    const known = WebDeletion.parse(ok(await yearRaw(b, id, 1984)));
    expect(known).toMatchObject({ next: 'confirm', plan: { upcoming: 0 }, deletion: null });
    // Nobody else's browser goes on with it.
    expect((await confirmRaw(page(), id)).statusCode).toBe(404);

    const commandId = randomUUID();
    const done = WebDeletion.parse(ok(await confirmRaw(b, id, commandId)));
    const deletesOn = new Date(w.clock.now().getTime() + 14 * DAY_MS).toISOString();
    expect(done).toMatchObject({ next: 'done', deletion: { deletesOn, cancelled: 0, kept: 0 } });
    // The lost answer, asked for again; and the page opened again later.
    expect(WebDeletion.parse(ok(await confirmRaw(b, id, commandId)))).toEqual(done);
    expect(said(await confirmRaw(b, id))).toEqual([409, 'proof_needed']);
    w.clock.advanceBy(20 * 60_000);
    expect(await readOf(b, id)).toMatchObject({ next: 'done', deletion: { deletesOn } });
    expect((await app.raw('GET', '/patient/session')).statusCode).toBe(401);
    expect((await b.call('GET', '/patient/session')).statusCode).toBe(401);

    // Back in the browser this time, by its cookie.
    const web = page();
    const signing = await provenAtDesk(web, '/patient/sign-in', {
      phone: app.phone,
      privacyVersion: 1,
    });
    const url = `/patient/sign-in/${signing}`;
    ok(await web.call('GET', url));
    await bySelf(signing);
    const year = await web.call('POST', `${url}/birth-year`, { year: 1984 });
    expect(PatientSignIn.parse(ok(year)).next).toBe('restore');
    expect(PatientSession.parse(ok(await restoreRaw(web))).deletesOn).toBeNull();
    expect(await readOf(b, id)).toMatchObject({ next: 'done', deletion: null });
  });

  it('offers what is ahead to be cancelled with it', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('09:20', NEXT_DAY));
    const b = page();
    const id = await provenAtDesk(b, WEB, { phone: app.phone });
    await readOf(b, id);
    await bySelf(id);
    const known = WebDeletion.parse(ok(await yearRaw(b, id, 1980)));
    expect(known.next).toBe('appointments');
    const done = WebDeletion.parse(ok(await confirmRaw(b, id, randomUUID(), 'keep')));
    expect(done.deletion).toMatchObject({ cancelled: 0, kept: 1 });
    const [row] = await db().select().from(appointment).where(eq(appointment.id, mine.id));
    expect(row?.status).toBe('booked');
  });

  it('after three wrong years only an identity paper goes on', async () => {
    const { app } = await withOwnChart(w);
    const b = page();
    const id = await provenAtDesk(b, WEB, { phone: app.phone });
    const paper = () => b.call('POST', `${WEB}/${id}/identity-claim`);
    expect(said(await paper())).toEqual([409, 'conflict']);
    for (let i = 0; i < 3; i += 1) await yearRaw(b, id, 1950);
    expect(await readOf(b, id)).toMatchObject({ next: 'reception', attemptsLeft: 0 });
    // The right year is too late.
    await yearRaw(b, id, 1984);
    expect((await readOf(b, id)).next).toBe('reception');
    const { code } = ReceptionCode.parse(ok(await paper()));
    const { claimId, kind } = await findCode(code);
    expect(kind).toBe('identity');
    const body = { commandId: randomUUID(), ...LAILA, birthYear: 1984, idSeen: true };
    ok(await post(w.app, `/patients/identity-claims/${claimId}/confirm`, body, w.desk.cookie));
    expect((await readOf(b, id)).next).toBe('confirm');
    await bySelf(id);
    expect(WebDeletion.parse(ok(await confirmRaw(b, id))).next).toBe('done');
  });

  it('says that a number has no account only to who proved it', async () => {
    const b = page();
    const phone = w.world.phone();
    const start = { phone, way: 'reception' };
    const { id } = PhoneProof.parse(ok(await b.call('POST', WEB, start)));
    expect(await readOf(b, id)).toMatchObject({ state: 'waiting', next: null });
    const proven = await provenAtDesk(b, WEB, { phone });
    expect(await readOf(b, proven)).toMatchObject({ next: 'no_account', plan: null });
    expect(said(await confirmRaw(b, proven))).toEqual([409, 'proof_needed']);
  });
});

describe('after fourteen days (criteria 6, 71)', () => {
  /** Where the account's id is, over every table and column that could hold it. */
  async function tracesOf(accountId: string): Promise<string[]> {
    const { rows: columns } = await db().execute<{ t: string; c: string }>(sql`
      select c.table_name as t, c.column_name as c from information_schema.columns c
      join information_schema.tables x using (table_schema, table_name)
      where c.table_schema = 'public' and x.table_type = 'BASE TABLE' and c.data_type = 'uuid'`);
    const found: string[] = [];
    for (const { t, c } of columns) {
      const { rows } = await db().execute(
        sql`select 1 from ${sql.identifier(t)} where ${sql.identifier(c)} = ${accountId} limit 1`,
      );
      if (rows.length > 0) found.push(`${t}.${c}`);
    }
    return found.sort();
  }

  it('leaves the clinic its own, and nothing else of the account', async () => {
    // A mother: her chart with answers of hers, a consent she gave, and an appointment.
    const { app, chart, me } = await withOwnChart(w);
    const none = { says: 'none', items: [] };
    const answers = { allergies: none, chronic: none, medicines: none, blood: null };
    await app.call('PUT', `/patient/persons/${me.id}/health`, {
      ...{ commandId: randomUUID(), expectVersion: 0 },
      ...answers,
    });
    await app.call('PUT', `/patient/persons/${me.id}/health/sharing`, {
      ...{ commandId: randomUUID(), clinicId: w.clinic.clinicId },
      on: true,
    });
    // A clinic it left before, and a try there that did not agree.
    const left = await w.world.clinic();
    await w.chart({ phone: app.phone, clinic: left });
    const strange = { phone: app.phone, clinic: left, who: { ...LAILA, given: 'هناء' } };
    const tried = await w.chart({ ...strange, birthDate: '1950-01-01' });
    const there = await app.found();
    const byName = (given: string) => ({
      id: there.find((c) => c.state === 'free' && c.givenName === given)?.id ?? '',
    });
    const gone = await app.link(byName(LAILA.given), me.id, 1984);
    await app.linkRaw(byName('هناء'), me.id, 1984);
    await app.call('DELETE', `/patient/links/${gone.id}`);
    await app.call('PUT', `/patient/favourites/${w.address}/${w.slug}`);
    const relative = await w.phoneApp();
    await relative.self({ ...LAILA, given: 'خالد' }, { sex: 'male', birthDate: '1980-01-01' });
    const wife = await relative.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
    const { code } = ConsentCode.parse(
      await app.call('POST', '/patient/consents/codes', { commandId: randomUUID() }),
    );
    const typed = { commandId: randomUUID(), code };
    await relative.call('POST', `/patient/persons/${wife.id}/consent`, typed);
    const mine = await booked(w, app, slot('12:30', NEXT_DAY), { personId: me.id });
    expect((await linkRows(chart.id)).map((l) => l.access)).toEqual(['file', 'file']);

    await deleted(app);
    const eraser = w.app.app.get(AccountEraser);
    w.clock.advanceBy(14 * DAY_MS - 60_000);
    await eraser.run();
    expect(await deletesOnOf(app)).not.toBeNull();
    w.clock.advanceBy(60_000);
    expect(await eraser.run()).toBeGreaterThanOrEqual(1);
    expect(await eraser.run()).toBe(0);

    expect(await tracesOf(app.accountId)).toEqual([
      'audit_event.target_id',
      'chart_link.account_id',
      'health_sharing.account_id',
      'online_booking.account_id',
    ]);
    const people = await db()
      .select()
      .from(patientPerson)
      .where(eq(patientPerson.accountId, app.accountId));
    expect(people).toEqual([]);
    const links = await linkRows(chart.id);
    expect(links.map((l) => [l.accountId === app.accountId, l.endedAt === null, l.access])).toEqual(
      [
        [true, false, 'file'],
        // Whoever read it by her consent reads it no more.
        [false, true, 'appointments'],
      ],
    );
    // Its number is on no link of its own; the try still counts, of nobody.
    const own = await db().select().from(chartLink).where(eq(chartLink.accountId, app.accountId));
    expect(own.map((l) => l.phoneHmac)).toEqual([null, null]);
    const [attempt] = await db()
      .select()
      .from(chartLinkAttempt)
      .where(eq(chartLinkAttempt.patientId, tried.id));
    expect(attempt).toMatchObject({ misses: 1, phoneTail: '000' });
    const [told] = await db()
      .select()
      .from(healthSharing)
      .where(eq(healthSharing.accountId, app.accountId));
    expect(told).toMatchObject({ shared: false, said: {} });
    const [kept] = await db().select().from(patient).where(eq(patient.id, chart.id));
    expect(kept).toMatchObject({ archivedAt: null, contactPhone: app.phone });
    const [visit] = await db().select().from(appointment).where(eq(appointment.id, mine.id));
    expect(visit?.patientId).toBe(chart.id);
    expect((await auditOf(app.accountId, 'auth.patient_erased')).length).toBe(1);

    // The number is nobody's: it opens a new account, which starts with nothing.
    const fresh = await w.phoneApp(app.phone);
    expect(fresh.accountId).not.toBe(app.accountId);
    expect(await fresh.persons()).toEqual([]);
  });
});
