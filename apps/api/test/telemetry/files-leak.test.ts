// Spec A-07 criterion 63 (slice A-07-08): a file's name, its text, the link that opens it and the
// platform's keys go through an upload that works, one refused, one that fails in the database and
// one the storage fails; then appear in no local log, exported span or log record, error event or
// audit row. The same for an attachment made of it and the note it is hidden with (A-07-09).
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkScope } from '../../src/access/index.ts';
import { StoredFiles } from '../../src/modules/files/index.ts';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { chartId } from '../appointments/support.ts';
import { pdf, sha256 } from '../files/support.ts';
import { type DayWorld, dayWorld } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const NAME = 'تقرير ميساء الشماع.pdf';
const FAILED_NAME = 'صورة لم تصل إلى القاعدة.pdf';
const TEXT = 'Synthetic-finding-5521';
const NOTE = 'أُرفقت صورة مريض آخر بالخطأ';

let test: TestTelemetry;
let errors: ErrorSink;
let garage: TestGarage;
let w: DayWorld;
/** What must show nowhere; the links' tokens join them. */
const secrets = [NAME, 'ميساء', FAILED_NAME, TEXT, NOTE];
interface Answer {
  uploadId?: string;
  id?: string;
  url?: string;
}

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
  w = await dayWorld(2026_12_97, { forwardLogs: true, storage: garage.config });
  secrets.push(garage.config.adminToken, garage.config.rootKeys.slice(3));
  const doctor = await w.member('doctor');
  const patientId = await chartId(w.world, w.clinic);
  const base = await listen(w.world.app.app);
  const bytes = pdf(2, TEXT);
  const send = async (method: string, path: string, body?: Record<string, unknown> | Buffer) => {
    const raw = Buffer.isBuffer(body);
    const type = raw ? 'application/octet-stream' : 'application/json';
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { cookie: doctor.cookie, ...(body ? { 'content-type': type } : {}) },
      ...(body ? { body: raw ? new Uint8Array(body) : JSON.stringify(body) } : {}),
    });
    const json = res.headers.get('content-type')?.includes('json') === true;
    return { status: res.status, body: json ? ((await res.json()) as Answer) : {} };
  };
  const start = (fileName: string, hash = sha256(bytes)) =>
    send('POST', '/files/uploads', {
      purpose: 'attachment',
      patientId,
      declaredMime: 'application/pdf',
      size: bytes.length,
      sha256: hash,
      fileName,
    });
  const begin = async (hash?: string) => {
    const { status, body } = await start(NAME, hash);
    expect(status).toBe(200);
    const path = `/files/uploads/${body.uploadId ?? ''}`;
    expect((await send('PUT', `${path}/chunks/0`, bytes)).status).toBe(200);
    return { id: body.uploadId ?? '', path };
  };
  // Each path below must really run.
  const { id, path } = await begin();
  expect((await send('POST', `${path}/commit`)).status).toBe(200);
  const scope = linkScope({ tenantId: w.clinic.clinicId, userId: doctor.userId });
  const { url } = w.world.app.app.get(StoredFiles).link(scope, id);
  secrets.push(url.split('/').at(-1) ?? url);
  expect((await send('GET', url)).status).toBe(200);
  expect((await send('GET', `${url}x`)).status).toBe(404);
  // A-07-09: attached, listed, opened and hidden with a note, once refused by the database.
  const attach = { commandId: randomUUID(), fileId: id, type: 'photo', paperDate: '2026-12-01' };
  const attached = await send('POST', `/clinical/patients/${patientId}/attachments`, attach);
  expect(attached.status).toBe(200);
  const one = `/clinical/attachments/${attached.body.id ?? ''}`;
  expect((await send('GET', `/clinical/patients/${patientId}/attachments`)).status).toBe(200);
  const opened = await send('POST', `${one}/link`);
  expect(opened.status).toBe(200);
  secrets.push(opened.body.url?.split('/').at(-1) ?? '');
  const admin = superuserDb(workerDatabaseName());
  await admin.execute(
    sql`alter table attachment add constraint refused check (hidden_note is null) not valid`,
  );
  expect((await send('POST', `${one}/hide`, { reason: 'other', note: NOTE })).status).toBe(500);
  await admin.execute(sql`alter table attachment drop constraint refused`);
  expect((await send('POST', `${one}/hide`, { reason: 'other', note: NOTE })).status).toBe(200);
  const other = await begin('b'.repeat(64));
  expect((await send('POST', `${other.path}/commit`)).status).toBe(400);
  expect((await start(NAME.repeat(40))).status).toBe(400);
  const db = superuserDb(workerDatabaseName());
  await db.execute(
    sql`alter table upload_session add constraint refused check (name_sealed is null) not valid`,
  );
  expect((await start(FAILED_NAME)).status).toBe(500);
  await db.execute(sql`alter table upload_session drop constraint refused`);
  const last = await start(FAILED_NAME);
  await garage.stop();
  const chunk = `/files/uploads/${last.body.uploadId ?? ''}/chunks/0`;
  expect((await send('PUT', chunk, bytes)).status).toBe(503);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('file leak test (A-07-08)', () => {
  it('no name, text, link or key appears in logs, spans, errors or audit', async () => {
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
