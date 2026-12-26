// Who may send, take and open a file (spec A-07 criteria 23, 24, Permissions; ADR-0054; slice
// A-07-08): each purpose by role; an upload is its sender's alone; a file is taken once, by its
// sender, for its purpose, and then stays; a link opens it for one person of one clinic for five
// minutes; uploads follow a merged chart; a clinic's storage away, or none, is 503.
import { randomUUID } from 'node:crypto';
import type { Tx } from '@shifa/db';
import { testDb } from '@shifa/db/testing';
import { startGarage, type TestGarage, testRootKey } from '@shifa/storage/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkScope } from '../../src/access/index.ts';
import { StoredFiles } from '../../src/modules/files/index.ts';
import { chartId } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { type PlatformAppOptions, platformApp } from '../platform/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf, get } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import {
  cancelOf,
  chunkOf,
  cleaned,
  commitOf,
  committed,
  type FileInput,
  fileRow,
  lapse,
  pdf,
  png,
  sent,
  sessionRow,
  started,
  startOf,
  statusOf,
} from './support.ts';

let garage: TestGarage;
let w: DayWorld;
let app: TestApp;
let doctor: Member;
let accountant: Member;
let photo: FileInput;
let expense: FileInput;
const others: TestApp[] = [];

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2026_12_99, { storage: garage.config });
  app = w.world.app;
  doctor = await w.member('doctor');
  accountant = await w.member('accountant');
  const bytes = await png();
  photo = { bytes, mime: 'image/png', patientId: await chartId(w.world, w.clinic) };
  expense = { bytes, mime: 'image/png', purpose: 'expense_photo', fileName: 'إيصال.png' };
}, 240_000);

afterAll(async () => {
  for (const other of others) await other.app.close();
  await app.app.close();
  await garage.stop();
});

const files = (of = app) => of.app.get(StoredFiles);
/** A scope as a using module hands it over. */
const scopeOf = (userId: string, tenantId = w.clinic.clinicId) => linkScope({ tenantId, userId });
const inClinic = <T>(fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: w.clinic.clinicId, userId: doctor.userId }, fn);
const take = (userId: string, id: string, patientId = photo.patientId ?? '') =>
  inClinic((tx) => files().take(tx, scopeOf(userId), id, { purpose: 'attachment', patientId }));

describe('sending', () => {
  it('an attachment: doctor, assistant, reception; an expense’s photo: who holds a drawer', async () => {
    const assistant = await w.member('assistant');
    const by = async (cookie: string) => [
      (await startOf(app, cookie, photo)).statusCode,
      (await startOf(app, cookie, expense)).statusCode,
    ];
    expect(await by(doctor.cookie)).toEqual([200, 403]);
    expect(await by(assistant.cookie)).toEqual([200, 403]);
    expect(await by(w.desk.cookie)).toEqual([200, 200]);
    expect(await by(accountant.cookie)).toEqual([403, 200]);
    expect(await by(w.owner)).toEqual([403, 200]);
  });

  it('an upload is its sender’s alone: everyone else finds nothing', async () => {
    const id = await started(app, w.desk.cookie, photo);
    await sent(app, w.desk.cookie, id, photo.bytes);
    const other = await w.world.clinic();
    for (const cookie of [doctor.cookie, w.owner, other.owner.cookie]) {
      const answers = [
        await statusOf(app, cookie, id),
        await chunkOf(app, cookie, id, 0, photo.bytes),
        await commitOf(app, cookie, id),
        await cancelOf(app, cookie, id),
      ];
      expect(answers.map((r) => r.statusCode)).toEqual([404, 404, 404, 404]);
    }
    expect((await commitOf(app, w.desk.cookie, id)).statusCode).toBe(200);
  });
});

describe('taking', () => {
  it('once, by its sender, for its purpose and chart; then nothing removes it', async () => {
    const { fileId } = await committed(app, doctor.cookie, photo);
    const asExpense = await inClinic((tx) =>
      files().take(tx, scopeOf(doctor.userId), fileId, { purpose: 'expense_photo' }),
    );
    expect(asExpense).toBeNull();
    expect(await take(w.desk.userId, fileId)).toBeNull();
    const otherChart = await chartId(w.world, w.clinic);
    expect(await take(doctor.userId, fileId, otherChart)).toBeNull();
    expect(await take(doctor.userId, fileId)).toMatchObject({ fileId });
    expect(await take(doctor.userId, fileId)).toBeNull();
    expect((await cancelOf(app, doctor.cookie, fileId)).statusCode).toBe(204);
    await lapse(fileId);
    await started(app, doctor.cookie, photo);
    await cleaned(app);
    expect(await sessionRow(fileId)).toBeUndefined();
    const { bytes, mime } = await files().thumbnail(scopeOf(doctor.userId), fileId);
    expect([mime, bytes.length > 0]).toEqual(['image/jpeg', true]);
    const link = files().link(scopeOf(doctor.userId), fileId);
    expect((await get(app, link.url, doctor.cookie)).rawPayload.equals(photo.bytes)).toBe(true);
  });

  it('its name opens for the module that uses it', async () => {
    const { fileId } = await committed(app, accountant.cookie, expense);
    const named = await inClinic((tx) => files().named(tx, [fileId]));
    expect(named.get(fileId)).toMatchObject({ fileId, fileName: 'إيصال.png' });
  });
});

describe('a link', () => {
  it('opens the file with its own type, and may do nothing else in the page', async () => {
    const bytes = pdf(2);
    const file = { ...photo, bytes, mime: 'application/pdf', fileName: 'تقرير.pdf' };
    const { fileId } = await committed(app, doctor.cookie, file);
    const { url, expiresAt } = files().link(scopeOf(doctor.userId), fileId);
    expect(new Date(expiresAt).getTime() - w.clock.now().getTime()).toBeLessThanOrEqual(300_000);
    const res = await get(app, url, doctor.cookie);
    expect(res.statusCode).toBe(200);
    expect(res.rawPayload.equals(bytes)).toBe(true);
    expect(res.headers).toMatchObject({
      'content-type': 'application/pdf',
      'content-length': String(bytes.length),
      'content-disposition': 'inline',
      'content-security-policy': "default-src 'none'; frame-ancestors 'self'",
      'cross-origin-resource-policy': 'same-origin',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
    });
  });

  it('is one person’s, of one clinic, unchanged, for five minutes, while the file is there', async () => {
    const { fileId } = await committed(app, doctor.cookie, photo);
    const { url } = files().link(scopeOf(doctor.userId), fileId);
    const status = async (to: string, cookie: string) => (await get(app, to, cookie)).statusCode;
    expect(await status(url, doctor.cookie)).toBe(200);
    expect((await app.app.inject({ url })).statusCode).toBe(401);
    expect(await status(url, w.desk.cookie)).toBe(404);
    const other = await w.world.clinic();
    expect(await status(url, other.owner.cookie)).toBe(404);
    // Made for the member, but of another clinic.
    const foreign = files().link(scopeOf(doctor.userId, other.clinicId), fileId);
    expect(await status(foreign.url, doctor.cookie)).toBe(404);
    const flipped = url.endsWith('A') ? 'Q' : 'A';
    expect(await status(`${url.slice(0, -1)}${flipped}`, doctor.cookie)).toBe(404);
    const missing = files().link(scopeOf(doctor.userId), randomUUID());
    expect(await status(missing.url, doctor.cookie)).toBe(404);
    w.clock.advanceBy(301_000);
    expect(await status(url, doctor.cookie)).toBe(404);
  });

  it('opens nothing for a member whose role reads no such file, however it was made', async () => {
    const { fileId } = await committed(app, w.desk.cookie, photo);
    const mine = files().link(scopeOf(w.desk.userId), fileId);
    expect((await get(app, mine.url, w.desk.cookie)).statusCode).toBe(404);
    const receipt = await committed(app, w.desk.cookie, expense);
    const own = files().link(scopeOf(w.desk.userId), receipt.fileId);
    expect((await get(app, own.url, w.desk.cookie)).statusCode).toBe(200);
  });
});

/** A second API process on the same database (whose pool closes with the first app to close). */
async function another(options: PlatformAppOptions): Promise<TestApp> {
  const made = await platformApp(w.clock, options);
  others.push(made);
  return made;
}

describe('with other parts of the platform', () => {
  it('an upload follows its chart into a merge', async () => {
    const [keep, other] = [await chartId(w.world, w.clinic), await chartId(w.world, w.clinic)];
    const id = await started(app, doctor.cookie, { ...photo, patientId: other });
    await merged(w.world, w.owner, keep, other);
    expect((await sessionRow(id))?.patientId).toBe(keep);
    await sent(app, doctor.cookie, id, photo.bytes);
    expect((await commitOf(app, doctor.cookie, id)).statusCode).toBe(200);
    // One that waited on a device and starts after the merge, too (audit PAT-08).
    const late = await started(app, doctor.cookie, { ...photo, patientId: other });
    expect((await sessionRow(late))?.patientId).toBe(keep);
  });

  it('an upload never waits for a chart a merge holds, so the two cannot block each other', async () => {
    const id = await started(app, doctor.cookie, photo);
    // A merge locks its charts first and reaches their uploads after.
    await inClinic(async (tx) => {
      await tx.execute(sql`select id from patient where id = ${photo.patientId} for update`);
      await sent(app, doctor.cookie, id, photo.bytes);
      expect((await commitOf(app, doctor.cookie, id)).statusCode).toBe(200);
      expect((await cancelOf(app, doctor.cookie, id)).statusCode).toBe(204);
    });
  });

  it('a new root key reaches the clinic with its next upload; old files still open', async () => {
    const { fileId } = await committed(app, doctor.cookie, photo);
    const storage = {
      ...garage.config,
      rootKeys: `${testRootKey('k2')},${garage.config.rootKeys}`,
    };
    const rotated = await another({ storage });
    const next = await committed(rotated, doctor.cookie, photo);
    expect((await fileRow(next.fileId))?.keyId).toBe('k2');
    const link = files(rotated).link(scopeOf(doctor.userId), fileId);
    expect((await get(rotated, link.url, doctor.cookie)).statusCode).toBe(200);
    // A process that still has the old key as current takes the clinic back to it.
    expect((await committed(app, doctor.cookie, photo)).size).toBe(photo.bytes.length);
  });

  it('storage away is 503 and changes nothing; without any the routes are 503', async () => {
    const id = await started(app, doctor.cookie, photo);
    const away = await another({
      storage: { ...garage.config, s3Url: 'http://127.0.0.1:9', adminUrl: 'http://127.0.0.1:9' },
    });
    const res = await chunkOf(away, doctor.cookie, id, 0, photo.bytes);
    expect([res.statusCode, errorOf(res).code]).toEqual([503, 'service_unavailable']);
    expect((await sessionRow(id))?.received).toBe(0);
    const none = await another({});
    expect((await startOf(none, doctor.cookie, photo)).statusCode).toBe(503);
    await sent(app, doctor.cookie, id, photo.bytes);
    expect((await commitOf(app, doctor.cookie, id)).statusCode).toBe(200);
  });
});
