// Helpers of the A-12-04 tests: the export's routes checked against their contracts, a code of the
// owner's authenticator never used before, a runner that does not wait as the real one does, and the
// rows of an export read past the API.
import { randomUUID } from 'node:crypto';
import {
  ClinicExportNotices,
  ClinicExportPage,
  ExportJob as ExportJobView,
  FileLink,
} from '@shifa/contracts';
import { clinicExport, clinicExportPart } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { FixedClock } from '@shifa/testing';
import { asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { ExportCleaner } from '../../src/modules/exports/export-cleaner.ts';
import { EXPORT_PACE, ExportJob, type ExportPace } from '../../src/modules/exports/export-job.ts';
import { damascusDay } from '../../src/modules/usage/index.ts';
import { del } from '../entitlements/support.ts';
import { PASSWORD, sessionCookie, signIn } from '../identity/support.ts';
import { STEP_MS, totpAt } from '../identity/totp.ts';
import type { TestApp } from '../support.ts';
import { type Clinic, get, post, type TeamWorld } from '../team/support.ts';

/** Of the archives here: synthetic. */
export const ARCHIVE = 'olive press, spring 26';
export const db = () => superuserDb(workerDatabaseName());

export interface Owner {
  cookie: string;
  manualKey: string;
}

export const quick = (app: TestApp, change: Partial<ExportPace> = {}): void => {
  const pace: ExportPace = { turnMs: 40, pulseMs: 25, leaseMs: 25, waitsMs: [5, 5], ...change };
  Object.assign(app.app.get<ExportPace>(EXPORT_PACE), pace);
};

/**
 * The real time, as `testClock()`, unless Damascus is about to begin another day: then just after it,
 * so «one a day» is one day through a file's tests.
 */
export function dayClock(): FixedClock {
  const now = new Date();
  const ahead = new Date(now.getTime() + 40 * 60_000);
  const midnight = new Date(`${damascusDay(ahead)}T00:01:00+03:00`);
  return new FixedClock(midnight > now ? midnight : now);
}

/** A code nobody used: the clock goes to the next one. */
export function freshCode(w: TeamWorld, { manualKey }: Owner): string {
  w.clock.advanceBy(STEP_MS);
  return totpAt(manualKey, w.clock.now());
}

export const startOf = (w: TeamWorld, owner: Owner, body: Record<string, unknown> = {}) =>
  post(
    w.app,
    '/clinic/exports',
    {
      commandId: randomUUID(),
      withFiles: true,
      archivePassword: ARCHIVE,
      password: PASSWORD,
      code: freshCode(w, owner),
      ...body,
    },
    owner.cookie,
  );
export const restartOf = (w: TeamWorld, owner: Owner, id: string, archivePassword = ARCHIVE) =>
  post(w.app, `/clinic/exports/${id}/restart`, { archivePassword }, owner.cookie);
export const statusOf = (w: TeamWorld, cookie: string, id: string) =>
  get(w.app, `/clinic/exports/${id}`, cookie);
export const removeOf = (w: TeamWorld, cookie: string, id: string) =>
  del(w.app, `/clinic/exports/${id}`, cookie);
export const linkOf = (w: TeamWorld, cookie: string, id: string, n = 1) =>
  post(w.app, `/clinic/exports/${id}/parts/${String(n)}/link`, {}, cookie);

export const job = (res: LightMyRequestResponse, status = 202): ExportJobView => {
  if (res.statusCode !== status) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return ExportJobView.parse(res.json());
};
export const pageOf = async (w: TeamWorld, cookie: string): Promise<ClinicExportPage> => {
  const res = await get(w.app, '/clinic/exports', cookie);
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return ClinicExportPage.parse(res.json());
};
export const noticesOf = async (w: TeamWorld, cookie: string) => {
  const res = await get(w.app, '/clinic/exports/notices', cookie);
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return ClinicExportNotices.parse(res.json()).items;
};

/** The exports being made here have ended, and what they left is removed. */
export async function ended(app: TestApp): Promise<void> {
  await app.app.get(ExportJob).settled();
  await app.app.get(ExportCleaner).settled();
}

/** An export begun and ended, as the page says it now. */
export async function made(w: TeamWorld, owner: Owner, body: Record<string, unknown> = {}) {
  const { id } = job(await startOf(w, owner, body));
  await ended(w.app);
  return job(await statusOf(w, owner.cookie, id), 200);
}

export function bytesOf(
  w: TeamWorld,
  cookie: string,
  url: string,
  headers: Record<string, string> = {},
) {
  return w.app.app.inject({ method: 'GET', url, headers: { cookie, ...headers } });
}

/** Every part of a ready export, through its links, as one file. */
export async function downloaded(
  w: TeamWorld,
  { cookie }: Owner,
  { id, parts }: ExportJobView,
): Promise<Buffer> {
  const all: Buffer[] = [];
  for (const { n } of parts) {
    const { url } = FileLink.parse((await linkOf(w, cookie, id, n)).json());
    const res = await bytesOf(w, cookie, url);
    if (res.statusCode !== 200) throw new Error(`part: ${String(res.statusCode)} ${res.body}`);
    all.push(res.rawPayload);
  }
  return Buffer.concat(all);
}

export async function rowOf(id: string) {
  const [row] = await db().select().from(clinicExport).where(eq(clinicExport.id, id));
  if (!row) throw new Error('no such export');
  return row;
}
export const partRows = (id: string) =>
  db()
    .select()
    .from(clinicExportPart)
    .where(eq(clinicExportPart.exportId, id))
    .orderBy(asc(clinicExportPart.n));

/** The day after, with the owner signed in anew: the clock passes every session's limit. */
export async function nextDay(w: TeamWorld, c: Clinic, owner: Owner, hours = 24): Promise<Owner> {
  w.clock.advanceBy(hours * 3_600_000);
  const phone = c.ownerPhone;
  const pending = sessionCookie(await signIn(w.app, phone));
  const passed = await post(
    w.app,
    '/auth/mfa/challenge',
    { method: 'totp', code: freshCode(w, owner) },
    pending,
  );
  if (passed.statusCode !== 200) throw new Error(`challenge: ${passed.body}`);
  return { ...owner, cookie: sessionCookie(passed) };
}
