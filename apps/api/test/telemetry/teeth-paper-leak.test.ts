// Spec B-01b (slice B-01-06; `docs/compliance/data-handling.md`): the mouth goes through its looking
// at, sends, refusals, taking back and paper, one of each failing in the database; then nothing of it
// is anywhere but in the clinical tables: not in local logs, exported spans or log records, error
// events, audit rows, kept commands or realtime signals.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import {
  auditEvent,
  clinicalCommand,
  clinicalDocument,
  patientReleaseVersion,
  realtimeOutbox,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { signedNow } from '../clinical/signing-support.ts';
import { noted, saveOf, section } from '../clinical/support.ts';
import { add, ask, dentalPack, dentist, draftOf, note, wrote } from '../clinical/teeth-support.ts';
import { DAY, type DayWorld, dayWorld } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

/** Typed by hand. The reason of an extraction is told to the patient; the others never are. */
const REASON = 'طلبه قبل سفره القريب';
const PRIVATE = {
  detail: 'مادة جُرّبت أول مرة',
  note: 'ينزف عند أدنى لمس',
  diagnosis: 'خراج مزمن مكتوم',
  wrong: 'قُرئت الصورة مقلوبة',
};
/** The words made of it, and the keys of the items: no other part of the product uses these. */
const MADE = ['سن فيه قشرة', 'على وجهه قشرة', 'بقي من السن جذره', 'veneer', 'root_remnant'];
const SECRETS = [REASON, ...Object.values(PRIVATE), ...MADE];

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
  w = await dayWorld(2028_04_05, { forwardLogs: true });
  const doctor = await dentist(w);
  await dentalPack(w, true);
  const { visitId, patientId } = await draftOf(w, doctor);
  const lesion = add('root_remnant', 14);
  await wrote(
    w,
    doctor.cookie,
    visitId,
    add('veneer', 21).sent,
    lesion.sent,
    add('filling', 45, 0, { surfaces: ['O'], detailText: PRIVATE.detail }).sent,
    add('extracted', 38, 0, { status: 'planned', reasonText: REASON }).sent,
    note(46, 0, PRIVATE.note).sent,
    ask('diagnosis', randomUUID(), 44, 0, {
      tooth: 44,
      diagnosisKind: 'pulp',
      text: PRIVATE.diagnosis,
    }),
  );
  const named = [{ recordId: lesion.recordId, version: 1 }];
  noted(
    await saveOf(w, doctor.cookie, visitId, [
      { ...section('examination', PRIVATE.note), dentalRecords: named },
    ]),
  );
  await signedNow(w, doctor.cookie, visitId);
  // Over HTTP, so the server's own spans are recorded with the queries'.
  const base = await listen(w.world.app.app);
  const send = async (method: string, path: string, body?: object) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie: doctor.cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    return {
      status: res.status,
      text,
      versions: () => (JSON.parse(text) as { versions: unknown }).versions,
    };
  };
  const teeth = `/clinical/visits/${visitId}/release/teeth`;
  const paper = `/clinical/patients/${patientId}/teeth`;
  const db = superuserDb(workerDatabaseName());

  // Each path below must really run.
  const copy = await send('POST', `${teeth}/preview`);
  expect([copy.status, copy.text.includes(REASON)]).toEqual([200, true]);
  for (const own of Object.values(PRIVATE)) expect(copy.text).not.toContain(own);
  const say = (expectVersion: number) =>
    send('PUT', teeth, { commandId: randomUUID(), expectVersion, versions: copy.versions() });
  await db.execute(
    sql`alter table patient_release_version add constraint refused check (mouth is null) not valid`,
  );
  const failed = await say(0);
  expect([failed.status, failed.text.includes(REASON)]).toEqual([500, false]);
  await db.execute(sql`alter table patient_release_version drop constraint refused`);
  expect((await say(0)).status).toBe(200);
  expect((await say(0)).status).toBe(409);

  const asked = { day: DAY, branchId: w.clinic.branchId };
  const page = await send('POST', `${paper}/preview`, asked);
  expect(page.status).toBe(200);
  for (const own of Object.values(PRIVATE)) expect(page.text).not.toContain(own);
  const print = () =>
    send('POST', `${paper}/issue`, {
      ...{ ...asked, commandId: randomUUID() },
      ...{ signing: 'hand', versions: page.versions() },
    });
  await db.execute(
    sql`alter table clinical_document add constraint refused check (kind <> 'dental_chart') not valid`,
  );
  expect((await print()).status).toBe(500);
  await db.execute(sql`alter table clinical_document drop constraint refused`);
  expect((await print()).status).toBe(200);

  const next = await draftOf(w, doctor, patientId);
  const wrong = ask('mark_wrong', lesion.recordId, 14, 1, { wrongReason: PRIVATE.wrong });
  await wrote(w, doctor.cookie, next.visitId, wrong);
  await signedNow(w, doctor.cookie, next.visitId);
  const seen = await send('GET', `/clinical/visits/${visitId}/release`);
  expect([seen.status, seen.text.includes('root_remnant')]).toEqual([200, true]);
  expect((await say(1)).status).toBe(409);
  const back = { commandId: randomUUID(), expectVersion: 1 };
  expect((await send('POST', `${teeth}/withdraw`, back)).status).toBe(200);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
}, 180_000);

afterAll(async () => {
  await stopErrorReporting();
  await w.world.app.app.close();
  await test.telemetry.shutdown();
});

it('nothing of the mouth leaves the clinical tables, and what is private is in no copy', async () => {
  const db = superuserDb(workerDatabaseName());
  const decode = (bytes: Uint8Array | undefined) =>
    new TextDecoder().decode(bytes ?? new Uint8Array());
  const spans = await test.spans();
  expect(spans.length).toBeGreaterThanOrEqual(10);
  expect(errors.text()).toContain('/clinical/visits/:id/release/teeth');
  const audit = await db.select().from(auditEvent);
  const signals = await db.select().from(realtimeOutbox);
  const places = {
    logs: w.world.app.logs.text(),
    spans: decode(JsonTraceSerializer.serializeRequest(spans)),
    records: decode(JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords())),
    errors: errors.text(),
    audit: JSON.stringify(audit),
    commands: JSON.stringify(await db.select().from(clinicalCommand)),
    signals: JSON.stringify(signals),
  };
  for (const [place, text] of Object.entries(places)) {
    expect(text.length, place).toBeGreaterThan(2);
    for (const secret of SECRETS)
      expect(text.includes(secret), `${secret} in ${place}`).toBe(false);
  }
  // No row of the audit says which tooth.
  expect(JSON.stringify(audit.map((r) => r.data))).not.toMatch(/"(tooth|area|surfaces|versions)"/);
  // It is where it belongs, without what a dentist writes for themselves.
  const versions = JSON.stringify(await db.select().from(patientReleaseVersion));
  const papers = JSON.stringify(await db.select().from(clinicalDocument));
  for (const kept of [versions, papers]) {
    expect(kept).toContain(REASON);
    for (const own of Object.values(PRIVATE)) expect(kept).not.toContain(own);
  }
});
