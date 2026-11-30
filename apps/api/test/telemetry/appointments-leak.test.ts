// A-04 "Money, abuse and privacy" for A-04-04: a booking's note (administrative text typed by
// staff) and its chart's name go through a booking with a note, a replay, a clashing id, refused
// saves (a note over 200 characters, a note with a control character, a taken slot, a time outside
// the hours) and a free-time read; then appear nowhere: not in local logs, exported spans or log
// records, error events, audit rows or the appointment's history. Free time carries ids and dates
// only.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { appointmentEvent, auditEvent } from '@shifa/db';
import {
  superuserDb,
  syntheticPhones,
  testAuthDb,
  testDb,
  testPlatformDb,
  workerDatabaseName,
} from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { bookingDoctorOf } from '../architecture/route-matrix.appointments.ts';
import { testClock } from '../identity/support.ts';
import {
  CLINIC_WEB_URL,
  createClinicViaApi,
  resetDatabase,
  setUpOwner,
  signedInAdmin,
} from '../platform/support.ts';
import { buildTestApp, type TestApp } from '../support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const [ADMIN, OWNER, CONTACT] = syntheticPhones(2026_12_16, 3) as [string, string, string];
const GIVEN = 'ميساء';
const FAMILY = 'الشماع';
const NOTE = 'تحضر مع ابنتها وتفضّل الاتصال عصرًا';
/** 09:00 and 10:00 in Damascus on a Monday of 2099, inside the matrix doctor's week. */
const NINE = '2099-01-05T06:00:00.000Z';
const TEN = '2099-01-05T07:00:00.000Z';

let test: TestTelemetry;
let errors: ErrorSink;
let current: TestApp;
let tenantId: string;

beforeAll(async () => {
  test = startTestTelemetry();
  errors = errorSink();
  startErrorReporting({
    dsn: TEST_DSN,
    release: 'shifa-api@0.0.0-test',
    environment: 'test',
    transport: errors.transport,
  });
  await resetDatabase();
  const clock = testClock();
  current = await buildTestApp({
    db: testDb(),
    authDb: testAuthDb(),
    platformDb: testPlatformDb(),
    clock,
    clinicWebUrl: CLINIC_WEB_URL,
    forwardLogs: true,
  });
  const base = await listen(current.app);
  const send = async (method: string, path: string, body?: unknown, cookie?: string) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(cookie ? { cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    return { status: res.status, json: text ? (JSON.parse(text) as Record<string, unknown>) : {} };
  };
  const admin = await signedInAdmin(current, clock, ADMIN);
  const created = await createClinicViaApi(current, admin.cookie, OWNER);
  tenantId = created.clinicId;
  const owner = (await setUpOwner(current, clock, created.linkUrl)).cookie;
  const doctor = await bookingDoctorOf(tenantId);
  const type = await send(
    'POST',
    '/scheduling/appointment-types',
    {
      name: 'استشارة تسريب',
      durationMinutes: 20,
      bufferMinutes: 5,
      colour: 'teal',
      doctorIds: null,
      roomIds: [],
    },
    owner,
  );
  expect(type.status).toBe(201);
  const chart = await send(
    'POST',
    '/patients',
    {
      id: randomUUID(),
      givenName: GIVEN,
      familyName: FAMILY,
      contactPhone: CONTACT,
      sex: 'female',
      age: { value: 34, unit: 'years' },
    },
    owner,
  );
  expect(chart.status).toBe(201);
  const body = {
    id: randomUUID(),
    patientId: String(chart.json['id']),
    branchId: doctor.branchId,
    doctorId: doctor.memberId,
    typeId: String(type.json['id']),
    start: NINE,
    queue: null,
    roomId: null,
    note: NOTE,
    source: 'phone',
    overbook: false,
  };
  const status = async (path: string, b: unknown) => (await send('POST', path, b, owner)).status;
  // Each path below must really run.
  expect(await status('/appointments', body)).toBe(201);
  expect(await status('/appointments', body)).toBe(201);
  expect(await status('/appointments', { ...body, note: `${NOTE} أيضًا` })).toBe(409);
  const fresh = { ...body, id: randomUUID() };
  expect(await status('/appointments', fresh)).toBe(409);
  expect(
    await status('/appointments', { ...fresh, start: TEN, note: `${NOTE}${'ا'.repeat(200)}` }),
  ).toBe(400);
  expect(await status('/appointments', { ...fresh, start: TEN, note: `${NOTE}\u0000` })).toBe(400);
  expect(await status('/appointments', { ...fresh, start: '2099-01-05T11:00:00.000Z' })).toBe(409);
  const free = await send(
    'GET',
    `/scheduling/free-time?branchId=${doctor.branchId}&doctorId=${doctor.memberId}&typeId=${String(type.json['id'])}&from=2099-01-05&to=2099-01-05`,
    undefined,
    owner,
  );
  expect(free.status).toBe(200);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
});

afterAll(async () => {
  await current.app.close();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('appointment leak test (A-04-04)', () => {
  it('no note or chart name appears in logs, spans, errors, audit or history', async () => {
    const db = superuserDb(workerDatabaseName());
    const audit = await db.select().from(auditEvent);
    expect(audit.map((r) => r.event)).toContain('appointment.created');
    const history = await db.select().from(appointmentEvent);
    expect(history).toHaveLength(1);
    expect((await test.spans()).length).toBeGreaterThan(0);
    const spans = new TextDecoder().decode(
      JsonTraceSerializer.serializeRequest(await test.spans()) ?? new Uint8Array(),
    );
    const logs = new TextDecoder().decode(
      JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords()) ??
        new Uint8Array(),
    );
    const stores = {
      'local logs': current.logs.text(),
      'exported spans': spans,
      'exported logs': logs,
      'error events': errors.text(),
      'audit rows': JSON.stringify(audit),
      history: JSON.stringify(history),
    };
    for (const [store, text] of Object.entries(stores)) {
      for (const secret of [NOTE, GIVEN, FAMILY]) {
        expect(text.includes(secret), `${store} holds a note or a name`).toBe(false);
      }
    }
  });
});
