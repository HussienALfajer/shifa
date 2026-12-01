// A-04 "Money, abuse and privacy" for A-04-05 parts 2 and 3: a chart's name, phone and a booking's
// note travel in the answers of the calendar's day (with `includePhone`), week and month, the
// chart's appointments card and history, and «مواعيد تحتاج نقلاً»; none of them appears in local
// logs, exported spans or log records, or error events. The queries carry ids and dates only.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { syntheticPhones, testAuthDb, testDb, testPlatformDb } from '@shifa/db/testing';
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

const [ADMIN, OWNER, CONTACT] = syntheticPhones(2026_12_28, 3) as [string, string, string];
const GIVEN = 'لمى';
const FAMILY = 'القباني';
const NOTE = 'تفضّل موعدًا صباحيًا بعد الثامنة';
/** 09:00 in Damascus on a Monday of 2099, inside the matrix doctor's week. */
const NINE = '2099-01-05T06:00:00.000Z';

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
    return { status: res.status, text };
  };
  const admin = await signedInAdmin(current, clock, ADMIN);
  const created = await createClinicViaApi(current, admin.cookie, OWNER);
  const owner = (await setUpOwner(current, clock, created.linkUrl)).cookie;
  const doctor = await bookingDoctorOf(created.clinicId);
  const type = await send(
    'POST',
    '/scheduling/appointment-types',
    {
      name: 'استشارة التقويم',
      durationMinutes: 20,
      bufferMinutes: 5,
      colour: 'teal',
      doctorIds: null,
      roomIds: [],
    },
    owner,
  );
  const typeId = (JSON.parse(type.text) as { id: string }).id;
  const chart = await send(
    'POST',
    '/patients',
    {
      id: randomUUID(),
      givenName: GIVEN,
      familyName: FAMILY,
      contactPhone: CONTACT,
      sex: 'female',
      age: { value: 28, unit: 'years' },
    },
    owner,
  );
  const patientId = (JSON.parse(chart.text) as { id: string }).id;
  const booked = await send(
    'POST',
    '/appointments',
    {
      id: randomUUID(),
      patientId,
      branchId: doctor.branchId,
      doctorId: doctor.memberId,
      typeId,
      start: NINE,
      queue: null,
      roomId: null,
      note: NOTE,
      source: 'phone',
      overbook: false,
    },
    owner,
  );
  expect(booked.status).toBe(201);
  const b = doctor.branchId;
  const reads = [
    `/scheduling/calendar/day?branchId=${b}&date=2099-01-05&includePhone=true`,
    `/scheduling/calendar/day?branchId=${b}&date=2099-01-05&groupBy=room`,
    `/scheduling/calendar/week?branchId=${b}&doctorId=${doctor.memberId}&from=2099-01-03`,
    `/scheduling/calendar/month?branchId=${b}&month=2099-01`,
    `/patients/${patientId}/appointments`,
    `/patients/${patientId}/appointments/history?page=1`,
    `/scheduling/needs-moving?branchId=${b}`,
  ];
  for (const path of reads) {
    const res = await send('GET', path, undefined, owner);
    expect(res.status, path).toBe(200);
  }
  // The day's answer does carry the name and the phone: the test reads them out of it.
  const day = await send('GET', reads[0] ?? '', undefined, owner);
  expect(day.text.includes(GIVEN) && day.text.includes(CONTACT)).toBe(true);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
});

afterAll(async () => {
  await current.app.close();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('calendar and chart card leak test (A-04-05)', () => {
  it('no chart name, phone or note appears in logs, spans or errors', async () => {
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
    };
    for (const [store, text] of Object.entries(stores)) {
      for (const secret of [NOTE, GIVEN, FAMILY, CONTACT, CONTACT.slice(-7)]) {
        expect(text.includes(secret), `${store} holds a name, a phone or a note`).toBe(false);
      }
    }
  });
});
