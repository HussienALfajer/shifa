// Spec A-08 (slice A-08-05; `docs/compliance/data-handling.md`): what a report says, to whom, the
// clinic's own fields on it, and what a plan bundle holds go through their saves, refusals, issue,
// applying and undoing, some failing in the database, then appear nowhere but in the clinical
// tables: not in local logs, exported spans or log records, error events, audit rows, kept commands
// or realtime signals.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { auditEvent, clinicalCommand, clinicalDocument, realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { partsWith, written } from '../clinical/bundles-support.ts';
import { freeLine, visitFor } from '../clinical/prescriptions-support.ts';
import { fields } from '../clinical/reports-support.ts';
import { registered } from '../patients/support.ts';
import { fieldOf } from '../patients/values-support.ts';
import { type DayWorld, dayWorld } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const SECRETS = {
  given: 'ميساء',
  family: 'الشماع',
  addressee: 'مدرسة الأمل النموذجية',
  history: 'سعال ليلي منذ أسبوعين',
  findings: 'خراخر في القاعدة اليمنى',
  failed: 'توصية لم تصل إلى القاعدة',
  allergy: 'حساسية البندق',
  field: 'معمل النسيج الشرقي',
  bundle: 'خلطة الشتاء الخاصة',
  diagnosis: 'إرهاق بعد السفر',
  drug: 'غسول الأعشاب المركب',
  advice: 'راجعنا إن عاد الألم ليلًا',
  other: 'نصيحة لم تُطبّق قط',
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
  w = await dayWorld(2027_04_08, { forwardLogs: true });
  const doctor = await w.doctor();
  const work = await fieldOf(w.world.app, w.owner, 'text', { label: 'جهة العمل', print: true });
  const chart = await registered(w.world, w.owner, {
    givenName: SECRETS.given,
    familyName: SECRETS.family,
    fields: { [work.key]: SECRETS.field },
  });
  const { visitId, patientId } = await visitFor(w, doctor, chart.id);
  // Over HTTP, so the server's own spans are recorded with the queries'.
  const base = await listen(w.world.app.app);
  const send = async (method: string, path: string, body?: Record<string, unknown>) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie: doctor.cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    const answer = (text.startsWith('{') ? JSON.parse(text) : {}) as Record<string, never>;
    return { status: res.status, body: answer as { id?: string; applicationId?: string } };
  };
  const db = superuserDb(workerDatabaseName());
  /** `run` while `table` refuses the row it writes last: 500. */
  const refusing = async (table: string, check: string, run: () => Promise<{ status: number }>) => {
    const target = sql.identifier(table);
    await db.execute(
      sql`alter table ${target} add constraint refused check (${sql.raw(check)}) not valid`,
    );
    expect((await run()).status).toBe(500);
    await db.execute(sql`alter table ${target} drop constraint refused`);
  };
  const command = () => ({ commandId: randomUUID() });

  // Each path below must really run.
  const begin = { kind: 'medical_report', visitId };
  const added = await send('POST', `/clinical/patients/${patientId}/reports`, {
    ...command(),
    ...begin,
  });
  const path = `/clinical/reports/${added.body.id ?? ''}`;
  const { addressee, history, findings } = SECRETS;
  const save = (expectVersion: number, answers: Record<string, string>) =>
    send('PUT', path, { expectVersion, answers: fields(answers) });
  const said = { addressee, history, findings };
  expect((await save(1, said)).status).toBe(200);
  expect((await save(1, { addressee, history })).status).toBe(409);
  expect((await save(2, { ...said, history: `${history}${'س'.repeat(4000)}` })).status).toBe(400);
  await refusing('report_draft', 'version < 3', () =>
    save(2, { ...said, recommendation: SECRETS.failed }),
  );
  expect((await send('GET', path)).status).toBe(200);
  const issue = () =>
    send('POST', `${path}/issue`, { ...command(), expectVersion: 2, signing: 'hand' });
  await refusing('clinical_document', 'year < 0', issue);
  const head = await issue();
  expect(head.status).toBe(200);
  expect((await send('GET', `/clinical/documents/${head.body.id ?? ''}`)).status).toBe(200);
  expect((await send('GET', '/me/report-addressees?kind=medical_report')).status).toBe(200);
  const allergy = { type: 'allergy', flagged: false, agent: SECRETS.allergy };
  expect((await send('POST', `/clinical/patients/${patientId}/history`, allergy)).status).toBe(200);
  const letter = { ...command(), kind: 'referral' };
  expect((await send('POST', `/clinical/patients/${patientId}/reports`, letter)).status).toBe(200);

  const parts = partsWith({
    diagnoses: [written(SECRETS.diagnosis)],
    lines: [freeLine(SECRETS.drug)],
    advice: SECRETS.advice,
  });
  const make = (name: string, body: Record<string, unknown>) =>
    send('POST', '/clinical/bundles', { ...command(), name, shared: true, ...body });
  const bundle = await make(SECRETS.bundle, { parts });
  expect(bundle.status).toBe(200);
  expect((await make(SECRETS.bundle, { parts })).status).toBe(409);
  await refusing('plan_bundle', 'version < 1', () =>
    make(`${SECRETS.bundle} ٢`, { parts: partsWith({ advice: SECRETS.other }) }),
  );
  const bundleId = bundle.body.id ?? '';
  const visit = `/clinical/visits/${visitId}`;
  const shown = await send('POST', `${visit}/bundle-preview`, { bundleId });
  expect(shown.status).toBe(200);
  const { visitVersion, diagnoses, lines } = shown.body as {
    visitVersion?: number;
    diagnoses?: { id: string }[];
    lines?: { id: string }[];
  };
  const apply = () =>
    send('POST', `${visit}/bundles`, {
      ...command(),
      bundleId,
      bundleVersion: 1,
      expectVersion: visitVersion,
      parts: [...(diagnoses ?? []), ...(lines ?? [])].map((p) => p.id).concat('advice'),
    });
  await refusing('plan_bundle_application', "bundle_name = 'x'", apply);
  const applied = await apply();
  expect(applied.status).toBe(200);
  const kept = await make(`${SECRETS.bundle} ٣`, { fromVisitId: visitId });
  expect(kept.status).toBe(200);
  const undo = `${visit}/bundles/${applied.body.applicationId ?? ''}`;
  expect((await send('DELETE', undo)).status).toBe(200);
  await flushErrors(2000);
}, 180_000);

afterAll(async () => {
  await stopErrorReporting();
  await w.world.app.app.close();
  await test.telemetry.shutdown();
});

it('nothing a report or a bundle says leaves the clinical tables', async () => {
  const db = superuserDb(workerDatabaseName());
  const decode = (bytes: Uint8Array | undefined) =>
    new TextDecoder().decode(bytes ?? new Uint8Array());
  // Fewer would mean the queries were not recorded, and nothing was proved.
  expect((await test.spans()).length).toBeGreaterThan(30);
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
  // They are where they belong.
  const [issued] = await db.select().from(clinicalDocument);
  for (const secret of [SECRETS.history, SECRETS.field]) {
    expect(JSON.stringify(issued)).toContain(secret);
  }
});
