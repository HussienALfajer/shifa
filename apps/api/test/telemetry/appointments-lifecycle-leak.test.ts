// A-04 "Money, abuse and privacy" for A-04-05 part 1: a booking's note and its chart's name and
// phone go through the detail read, a confirmation, a refused (stale) cancellation, a refused
// reschedule (a taken time), a reschedule and a cancellation; then appear nowhere: not in local
// logs, exported spans or log records, error events, audit rows or the appointment's history.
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

const [ADMIN, OWNER, CONTACT] = syntheticPhones(2026_12_22, 3) as [string, string, string];
const GIVEN = 'ريتاج';
const FAMILY = 'الحمصي';
const NOTE = 'تأتي بعد الدوام المدرسي فقط';
/** 09:00, 10:00 and 11:00 in Damascus on a Monday of 2099, inside the matrix doctor's week. */
const NINE = '2099-01-05T06:00:00.000Z';
const TEN = '2099-01-05T07:00:00.000Z';
const ELEVEN = '2099-01-05T08:00:00.000Z';

let test: TestTelemetry;
let errors: ErrorSink;
let current: TestApp;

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
  const owner = (await setUpOwner(current, clock, created.linkUrl)).cookie;
  const doctor = await bookingDoctorOf(created.clinicId);
  const type = await send(
    'POST',
    '/scheduling/appointment-types',
    {
      name: 'استشارة دورة',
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
      age: { value: 12, unit: 'years' },
    },
    owner,
  );
  expect(chart.status).toBe(201);
  const book = (start: string, note: string | null) =>
    send(
      'POST',
      '/appointments',
      {
        id: randomUUID(),
        patientId: String(chart.json['id']),
        branchId: doctor.branchId,
        doctorId: doctor.memberId,
        typeId: String(type.json['id']),
        start,
        queue: null,
        roomId: null,
        note,
        source: 'phone',
        overbook: false,
      },
      owner,
    );
  const card = await book(NINE, NOTE);
  expect(card.status).toBe(201);
  expect((await book(ELEVEN, null)).status).toBe(201);
  const id = String(card.json['id']);
  const detail = await send('GET', `/appointments/${id}`, undefined, owner);
  expect(detail.status).toBe(200);
  expect(detail.json['note']).toBe(NOTE);
  const first = String(card.json['updatedAt']);
  const confirmed = await send(
    'POST',
    `/appointments/${id}/confirm`,
    { channel: 'whatsapp', expectedUpdatedAt: first },
    owner,
  );
  expect(confirmed.status).toBe(200);
  const stale = await send(
    'POST',
    `/appointments/${id}/cancel`,
    { reason: 'clinic', expectedUpdatedAt: first },
    owner,
  );
  expect(stale.status).toBe(409);
  const now = String(confirmed.json['updatedAt']);
  const move = (start: string, expectedUpdatedAt: string) =>
    send(
      'POST',
      `/appointments/${id}/reschedule`,
      {
        doctorId: doctor.memberId,
        typeId: String(type.json['id']),
        start,
        queue: null,
        roomId: null,
        overbook: false,
        expectedUpdatedAt,
      },
      owner,
    );
  expect((await move(ELEVEN, now)).status).toBe(409);
  const moved = await move(TEN, now);
  expect(moved.status).toBe(200);
  const cancelled = await send(
    'POST',
    `/appointments/${id}/cancel`,
    { reason: 'patient_request', expectedUpdatedAt: String(moved.json['updatedAt']) },
    owner,
  );
  expect(cancelled.status).toBe(200);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
});

afterAll(async () => {
  await current.app.close();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('appointment lifecycle leak test (A-04-05)', () => {
  it('no note, chart name or phone appears in logs, spans, errors, audit or history', async () => {
    const db = superuserDb(workerDatabaseName());
    const audit = await db.select().from(auditEvent);
    expect(audit.map((r) => r.event)).toEqual(
      expect.arrayContaining([
        'appointment.confirmed',
        'appointment.rescheduled',
        'appointment.cancelled',
      ]),
    );
    const history = await db.select().from(appointmentEvent);
    expect(history.map((r) => r.kind).sort()).toEqual([
      'cancelled',
      'confirmed',
      'created',
      'created',
      'rescheduled',
    ]);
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
      for (const secret of [NOTE, GIVEN, FAMILY, CONTACT, CONTACT.slice(-7)]) {
        expect(text.includes(secret), `${store} holds a note, a name or a phone`).toBe(false);
      }
    }
  });
});
