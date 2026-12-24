// Spec A-09 criteria 18, 19, 57 (slice A-09-02): numbers, lids, message texts, codes, QR values, proof
// cookies and the gateway's keys go through linking, inbound messages, a trial, a proof, a password
// set and a claim, some refused and some failing in the database or at the gateway; then appear in
// no local log, exported span or log record, error event, audit row or realtime signal.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { auditEvent, realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { PhoneClaims } from '../../src/modules/identity/index.ts';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import {
  CLINIC_NUMBER,
  call,
  chatOf,
  linkBody,
  type MessagingWorld,
  messagingWorld,
  PLATFORM_NUMBER,
  PLATFORM_SESSION,
  sessionOf,
} from '../messaging/support.ts';
import { activeMember } from '../team/support.ts';
import { started, startMyPhone, startReset, writesTo } from '../verification/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { startTestTelemetry, type TestTelemetry } from './support.ts';

const TEXT = 'نص سري من مريض تجريبي';
const HIDDEN = '700900800700@lid';
const PASSWORD = 'violet harbour stone 58';

let test: TestTelemetry;
let errors: ErrorSink;
let w: MessagingWorld;
const secrets = [
  TEXT,
  HIDDEN.slice(0, 12),
  PASSWORD,
  CLINIC_NUMBER.slice(4),
  PLATFORM_NUMBER.slice(4),
  // The keys the fake containers are called with and sign by.
  ...['platform-api-', 'platform-hmac-', 'clinics-api-', 'clinics-hmac-'].map((k) => `${k}kkkk`),
];

beforeAll(async () => {
  test = startTestTelemetry();
  errors = errorSink();
  startErrorReporting({
    dsn: TEST_DSN,
    release: 'shifa-api@0.0.0-test',
    environment: 'test',
    transport: errors.transport,
  });
  w = await messagingWorld(2026_12_24_16, { forwardLogs: true });
  const db = superuserDb(workerDatabaseName());
  const clinic = await w.clinic();
  const session = sessionOf(clinic.clinicId);
  const owner = clinic.owner.cookie;
  const ok = async (res: ReturnType<typeof call>, status = 200) => {
    const { statusCode, body } = await res;
    expect(statusCode, body).toBe(status);
    return JSON.parse(body === '' ? '{}' : body) as Record<string, string>;
  };

  // Linking, by the owner and by the super admin.
  await ok(call(w.app, 'POST', '/messaging/whatsapp/link', owner, linkBody()));
  secrets.push((await ok(call(w.app, 'GET', '/messaging/whatsapp/qr', owner)))['value'] ?? '?');
  await w.clinics.scan(session, CLINIC_NUMBER);
  const command = { commandId: randomUUID() };
  await ok(call(w.app, 'POST', '/platform/messaging/link', w.admin.cookie, command));
  const qr = await ok(call(w.app, 'GET', '/platform/messaging/qr', w.admin.cookie));
  secrets.push(qr['value'] ?? '?');
  await w.platform.scan(PLATFORM_SESSION, PLATFORM_NUMBER);

  // Messages: ordinary, stopped, hidden, one the database refuses, one the gateway cannot place.
  const patient = w.phone();
  secrets.push(patient.slice(4), clinic.ownerPhone.slice(4));
  const from = chatOf(patient);
  await w.clinics.inbound(session, { from, body: TEXT });
  w.clock.advanceBy(1000);
  w.clinics.sendMode = 'fault';
  await w.clinics.inbound(session, { from, body: 'إيقاف' });
  await w.settled();
  w.clinics.sendMode = 'ok';
  w.clinics.lids.set(HIDDEN, null);
  await w.clinics.inbound(session, { from: HIDDEN, body: TEXT });
  await db.execute(
    sql`alter table whatsapp_opt_in add constraint refused check (state = 'none') not valid`,
  );
  const failed = await w.clinics.inbound(session, { from: chatOf(w.phone()), body: TEXT });
  expect(failed.status).toBeGreaterThanOrEqual(500);
  await db.execute(sql`alter table whatsapp_opt_in drop constraint refused`);
  w.clinics.down = true;
  await w.clinics.inbound(session, { from: HIDDEN, body: TEXT });
  w.clinics.down = false;

  // The owner's trial.
  await ok(call(w.app, 'POST', '/messaging/whatsapp/test', owner, command), 201);
  w.clock.advanceBy(1000);
  await w.clinics.inbound(session, { from: chatOf(clinic.ownerPhone), body: TEXT });
  await w.settled();

  // A phone proven for an account, and for a new password.
  const m = await activeMember(w, clinic, [{ role: 'receptionist', branchId: null }]);
  secrets.push(m.phone.slice(4));
  const mine = started(await startMyPhone(w, m.cookie));
  await writesTo(w, m.phone, mine.text);
  const reset = started(await startReset(w, m.phone));
  await writesTo(w, w.phone(), reset.text);
  await writesTo(w, m.phone, reset.text);
  for (const proof of [mine, reset]) secrets.push(proof.code, proof.cookie.split('=')[1] ?? '?');
  const url = `/auth/password-reset/${reset.id}/complete`;
  await ok(call(w.app, 'POST', url, reset.cookie, { password: m.phone }), 400);
  await ok(call(w.app, 'POST', url, reset.cookie, { password: PASSWORD }), 204);

  // A claim found and confirmed at reception.
  const claim = await w.app.app
    .get(PhoneClaims)
    .createClaim({ phoneE164: patient, deviceSecret: randomUUID() });
  secrets.push(claim.code);
  await ok(call(w.app, 'POST', '/patients/phone-claims/find', owner, { code: claim.code }));
  await ok(
    call(w.app, 'POST', `/patients/phone-claims/${claim.claimId}/confirm`, owner, {
      ...command,
      personPresent: true,
    }),
  );
  await flushErrors(2000);
}, 240_000);

afterAll(async () => {
  await w.close();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

it('no number, text, code, QR, cookie or key appears anywhere but where it belongs', async () => {
  expect((await test.spans()).length).toBeGreaterThan(0);
  const decode = (bytes: Uint8Array | undefined) =>
    new TextDecoder().decode(bytes ?? new Uint8Array());
  const db = superuserDb(workerDatabaseName());
  const stores = {
    'local logs': w.app.logs.text(),
    'exported spans': decode(JsonTraceSerializer.serializeRequest(await test.spans())),
    'exported logs': decode(
      JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords()),
    ),
    'error events': errors.text(),
    'audit rows': JSON.stringify(await db.select().from(auditEvent)),
    signals: JSON.stringify(await db.select().from(realtimeOutbox)),
  };
  for (const [store, text] of Object.entries(stores)) {
    expect(text.length, store).toBeGreaterThan(2);
    secrets.forEach((secret, i) => {
      expect(secret.length, `secret ${String(i)}`).toBeGreaterThan(5);
      expect(text.includes(secret), `${store} holds secret ${String(i)}`).toBe(false);
    });
  }
});
