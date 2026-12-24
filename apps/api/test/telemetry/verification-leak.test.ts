// Spec A-11a "Money, abuse and privacy" (slice A-11a-02; ADR-0063): a doctor's name, licence number
// and papers, the platform's notes and reasons, a searched name, a text for the public page and a
// clinic's address go through requests that work, are refused and fail in the database; then appear
// in no local log, exported span or log record, error event or audit row.
import { createHash, randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { png } from '../files/support.ts';
import { type DayWorld, dayWorld } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const NAME = 'ميساء الشماع';
const SEARCHED = 'الشماع';
const LICENCE = 'LX-55210';
const NOTE = 'صورة الهوية مقصوصة';
const REASON = 'بلاغ من النقابة';
const TEXT = 'خبرة في تقويم الأسنان';
const ADDRESS = 'nowhere-street-9';

let test: TestTelemetry;
let errors: ErrorSink;
let garage: TestGarage;
let w: DayWorld;
const secrets = [NAME, SEARCHED, LICENCE, 'lx55210', NOTE, REASON, TEXT, ADDRESS];

beforeAll(async () => {
  test = startTestTelemetry();
  errors = errorSink();
  startErrorReporting({
    dsn: TEST_DSN,
    release: 'shifa-api@0.0.0-test',
    environment: 'test',
    transport: errors.transport,
  });
  garage = await startGarage();
  w = await dayWorld(2026_12_24_10, { forwardLogs: true, storage: garage.config });
  secrets.push(garage.config.adminToken, garage.config.rootKeys.slice(3));
  const doctor = await w.member('doctor');
  const admin = w.world.admin.cookie;
  const base = await listen(w.world.app.app);
  const call = async (
    status: number,
    method: string,
    path: string,
    body?: Record<string, unknown> | Buffer,
    cookie = doctor.cookie,
  ): Promise<Record<string, unknown>> => {
    const raw = Buffer.isBuffer(body);
    const type = raw ? 'application/octet-stream' : 'application/json';
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { cookie, ...(body ? { 'content-type': type } : {}) },
      ...(body ? { body: raw ? new Uint8Array(body) : JSON.stringify(body) } : {}),
    });
    // Each path must really run as it says.
    expect(res.status, `${method} ${path}`).toBe(status);
    const json = res.headers.get('content-type')?.includes('json') === true;
    return json ? ((await res.json()) as Record<string, unknown>) : {};
  };
  const command = (expectVersion: number) => ({ commandId: randomUUID(), expectVersion });
  const bytes = await png();
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  secrets.push(bytes.toString('base64').slice(0, 60));
  for (const kind of ['identity', 'degree', 'licence']) {
    const start = { kind, type: 'image/png', size: bytes.length, sha256 };
    const { uploadId } = await call(200, 'POST', '/me/verification/papers', start);
    const paper = `/me/verification/papers/${String(uploadId)}`;
    await call(200, 'PUT', `${paper}/chunks/0`, bytes);
    await call(200, 'POST', `${paper}/commit`);
  }
  const details = { name: NAME, specialty: 'dental', licenceNumber: LICENCE, licenceEndsOn: null };
  const submit = '/me/verification/submit';
  await call(400, 'POST', submit, { ...command(0), ...details, licenceEndsOn: '2020-01-01' });
  const db = superuserDb(workerDatabaseName());
  await db.execute(
    sql`alter table doctor_verification add constraint refused check (sent_licence = '') not valid`,
  );
  await call(500, 'POST', submit, { ...command(0), ...details });
  await db.execute(sql`alter table doctor_verification drop constraint refused`);
  await call(200, 'POST', submit, { ...command(0), ...details });

  const search = { name: SEARCHED };
  await call(200, 'POST', '/platform/verifications/search', search, admin);
  await call(403, 'POST', '/platform/verifications/search', search);
  const one = `/platform/verifications/${doctor.userId}`;
  const { papers } = await call(200, 'GET', one, undefined, admin);
  await call(
    200,
    'GET',
    `${one}/papers/${String((papers as { id: string }[])[0]?.id)}`,
    undefined,
    admin,
  );
  const back = { papers: [{ kind: 'identity', note: NOTE }] };
  await call(409, 'POST', `${one}/return`, { ...command(9), ...back }, admin);
  await call(200, 'POST', `${one}/approve`, { ...command(1), specialty: 'dental' }, admin);
  await call(200, 'POST', `${one}/stop`, { ...command(2), reason: REASON }, admin);

  await call(200, 'PUT', '/me/public-profile/text', { ...command(1), text: TEXT });
  await call(400, 'PUT', '/me/public-profile/text', { ...command(2), text: `${TEXT} a.com` });
  await call(200, 'POST', '/public-page/address/check', { address: ADDRESS }, w.owner);
  await call(409, 'POST', '/public-page/publish', { ...command(0), address: ADDRESS }, w.owner);
  await call(404, 'GET', `/public/clinics/${ADDRESS}`);
  await call(404, 'GET', `/public/clinics/${ADDRESS}/doctors/dr-1?branch=b-1`);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('verification and public page leak test (A-11a-02)', () => {
  it('no name, licence, note, text or address appears in logs, spans, errors or audit', async () => {
    expect((await test.spans()).length).toBeGreaterThan(0);
    const decode = (bytes: Uint8Array | undefined) =>
      new TextDecoder().decode(bytes ?? new Uint8Array());
    const stores = {
      'local logs': w.world.app.logs.text(),
      'exported spans': decode(JsonTraceSerializer.serializeRequest(await test.spans())),
      'exported logs': decode(
        JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords()),
      ),
      'error events': errors.text(),
      'audit rows': JSON.stringify(
        await superuserDb(workerDatabaseName()).select().from(auditEvent),
      ),
    };
    for (const [store, text] of Object.entries(stores)) {
      expect(text.length, store).toBeGreaterThan(2);
      secrets.forEach((secret, i) => {
        expect(text.includes(secret), `${store} holds secret ${String(i)}`).toBe(false);
      });
    }
  });
});
