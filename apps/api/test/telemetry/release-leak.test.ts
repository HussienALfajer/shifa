// Spec A-11b (slice A-11b-03; `docs/compliance/data-handling.md`): what a visit's summary tells its
// patient goes through its draft, sends, refusals and taking back, one failing in the database, then
// appears nowhere but in the clinical tables: not in local logs, exported spans or log records, error
// events, audit rows, kept commands or realtime signals.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { auditEvent, clinicalCommand, patientReleaseVersion, realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { visitFor } from '../clinical/prescriptions-support.ts';
import { signedNow } from '../clinical/signing-support.ts';
import { noted, saveOf, section } from '../clinical/support.ts';
import { type DayWorld, dayWorld } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const SECRETS = {
  plan: 'كمادات دافئة صباحًا',
  found: 'تهيّج في الأذن الوسطى',
  todo: 'قطرة مرتين بعد الاستحمام',
  followUp: 'نراك بعد انتهاء القطرة',
  long: 'نصّ أطول مما يُرسل',
  failed: 'جملة لم تصل إلى القاعدة',
};

let test: TestTelemetry;
let errors: ErrorSink;
let w: DayWorld;

beforeAll(async () => {
  test = startTestTelemetry();
  errors = errorSink();
  startErrorReporting({
    dsn: TEST_DSN,
    release: 'shifa-api@0.0.0-test',
    environment: 'test',
    transport: errors.transport,
  });
  w = await dayWorld(2027_04_15, { forwardLogs: true });
  const doctor = await w.doctor();
  const { visitId } = await visitFor(w, doctor);
  noted(await saveOf(w, doctor.cookie, visitId, [section('plan', SECRETS.plan)]));
  await signedNow(w, doctor.cookie, visitId);
  // Over HTTP, so the server's own spans are recorded with the queries'.
  const base = await listen(w.world.app.app);
  const send = async (method: string, part: string, body?: Record<string, unknown>) => {
    const res = await fetch(`${base}/clinical/visits/${visitId}/release${part}`, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie: doctor.cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: res.status, text: await res.text() };
  };
  const { found, todo, followUp } = SECRETS;
  const say = (expectVersion: number, extra: Record<string, unknown> = {}) =>
    send('PUT', '/summary', {
      commandId: randomUUID(),
      found,
      todo,
      followUp,
      expectVersion,
      ...extra,
    });

  // Each path below must really run.
  const draft = await send('POST', '/draft');
  expect([draft.status, draft.text.includes(SECRETS.plan)]).toEqual([200, true]);
  expect((await say(0)).status).toBe(200);
  expect((await say(0)).status).toBe(409);
  const long = await say(1, { todo: `${SECRETS.long}${'س'.repeat(1000)}` });
  expect([long.status, long.text.includes(SECRETS.long)]).toEqual([400, false]);
  const db = superuserDb(workerDatabaseName());
  await db.execute(
    sql`alter table patient_release_version add constraint refused check (version < 2) not valid`,
  );
  const failed = await say(1, { todo: SECRETS.failed });
  expect([failed.status, failed.text.includes(SECRETS.failed)]).toEqual([500, false]);
  await db.execute(sql`alter table patient_release_version drop constraint refused`);
  expect((await send('GET', '')).status).toBe(200);
  const taken = { commandId: randomUUID(), expectVersion: 1 };
  expect((await send('POST', '/summary/withdraw', taken)).status).toBe(200);
  await flushErrors(2000);
}, 180_000);

afterAll(async () => {
  await stopErrorReporting();
  await w.world.app.app.close();
  await test.telemetry.shutdown();
});

it('nothing a summary says leaves the clinical tables', async () => {
  const db = superuserDb(workerDatabaseName());
  const decode = (bytes: Uint8Array | undefined) =>
    new TextDecoder().decode(bytes ?? new Uint8Array());
  // The seven requests above: fewer would mean one was not recorded.
  expect((await test.spans()).length).toBeGreaterThanOrEqual(7);
  const places = {
    logs: w.world.app.logs.text(),
    spans: decode(JsonTraceSerializer.serializeRequest(await test.spans())),
    records: decode(JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords())),
    errors: errors.text(),
    audit: JSON.stringify(await db.select().from(auditEvent)),
    commands: JSON.stringify(await db.select().from(clinicalCommand)),
    signals: JSON.stringify(await db.select().from(realtimeOutbox)),
  };
  for (const [place, text] of Object.entries(places)) {
    expect(text.length, place).toBeGreaterThan(2);
    for (const [what, secret] of Object.entries(SECRETS)) {
      expect(text.includes(secret), `${what} in ${place}`).toBe(false);
    }
  }
  // It is where it belongs, in both versions.
  const kept = await db.select({ todo: patientReleaseVersion.todo }).from(patientReleaseVersion);
  expect(kept).toEqual([{ todo: SECRETS.todo }, { todo: SECRETS.todo }]);
});
