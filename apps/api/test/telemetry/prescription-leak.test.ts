// Spec A-08 (slices A-08-03, A-08-04; `docs/compliance/data-handling.md`): the drugs, instructions, advice,
// reasons and names of a prescription go through its saves, checks, refusals, issue, cancelling and
// templates, some failing in the database, then appear nowhere but in its own tables: not in local
// logs, exported spans or log records, error events, audit rows, kept commands or realtime signals.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { DRUGS_2026_1, PUBLISHED_ALLERGENS } from '@shifa/clinical-templates';
import { auditEvent, clinicalCommand, clinicalDocument, realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { DocumentPdfs } from '../../src/modules/clinical/document-pdfs.ts';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { enableList } from '../clinical/diagnoses-support.ts';
import { type FakePdfService, startFakePdfService } from '../clinical/pdf-service.ts';
import {
  AMOXICILLIN,
  freeLine,
  line,
  seenOf,
  unnamed,
  visitFor,
} from '../clinical/prescriptions-support.ts';
import { registered } from '../patients/support.ts';
import { type DayWorld, dayWorld } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const SECRETS = {
  given: 'ميساء',
  family: 'الشماع',
  drug: 'غسول الأعشاب المركب',
  instruction: 'مضمضة قبل النوم بساعة',
  note: 'رجّ العبوة جيدًا',
  advice: 'راجعنا إن عاد الألم ليلًا',
  failed: 'نصيحة لم تصل إلى القاعدة',
  agent: 'البنسلين',
  reason: 'تناوله مرتين دون تفاعل',
  cancelNote: 'كُتبت لمريض الموعد السابق',
  template: 'خلطة الأعشاب الصباحية',
  listed: 'amoxicillin',
  listedAr: 'أموكسيسيلين',
};

let test: TestTelemetry;
let errors: ErrorSink;
let w: DayWorld;
let service: FakePdfService;

beforeAll(async () => {
  test = startTestTelemetry();
  errors = errorSink();
  startErrorReporting({
    dsn: TEST_DSN,
    release: 'shifa-api@0.0.0-test',
    environment: 'test',
    transport: errors.transport,
  });
  service = await startFakePdfService();
  w = await dayWorld(2027_03_15, {
    forwardLogs: true,
    pdf: service.config,
    clinicalContent: {
      ...PUBLISHED_CONTENT,
      drugs: [DRUGS_2026_1],
      allergens: PUBLISHED_ALLERGENS,
    },
  });
  await enableList('drugs', '2026.1');
  await enableList('allergens', '2026.1');
  const doctor = await w.doctor();
  const chart = await registered(w.world, w.owner, {
    givenName: SECRETS.given,
    familyName: SECRETS.family,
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
    const answer = (text.startsWith('{') ? JSON.parse(text) : {}) as { id?: string };
    return { status: res.status, body: answer };
  };
  const allergy = { type: 'allergy', flagged: false, agent: SECRETS.agent };
  expect((await send('POST', `/clinical/patients/${patientId}/history`, allergy)).status).toBe(200);
  const added = await send('POST', `/clinical/visits/${visitId}/prescriptions`, {
    commandId: randomUUID(),
  });
  const rx = `/clinical/prescriptions/${added.body.id ?? ''}`;
  const lines = [
    line(AMOXICILLIN, { note: SECRETS.note }),
    freeLine(SECRETS.drug, SECRETS.instruction),
  ];
  const save = async (expectVersion: number, advice: string, sent: unknown = lines) => {
    const deviceTime = new Date().toISOString();
    const body = { commandId: randomUUID(), deviceTime, expectVersion, lines: sent, advice };
    return (await send('PUT', rx, body)).status;
  };
  // Each path below must really run.
  expect(await save(1, SECRETS.advice)).toBe(200);
  expect(await save(1, SECRETS.advice)).toBe(409);
  expect(await save(2, SECRETS.advice, [{ ...lines[1], drug: { source: 'x' } }])).toBe(400);
  const db = superuserDb(workerDatabaseName());
  await db.execute(sql`alter table prescription add constraint refused check (version < 3)`);
  expect(await save(2, SECRETS.failed)).toBe(500);
  await db.execute(sql`alter table prescription drop constraint refused`);
  expect((await send('GET', rx)).status).toBe(200);
  const seen = await seenOf(w, doctor.cookie, added.body.id ?? '', lines[0]?.id ?? '');
  const search = { query: SECRETS.listed, prescriptionId: added.body.id };
  expect((await send('POST', '/clinical/drugs/search', search)).status).toBe(200);
  const choice = { signing: 'hand', diagnosis: false };
  expect((await send('POST', `${rx}/preview`, choice)).status).toBe(200);
  const issue = (expectVersion: number) =>
    send('POST', `${rx}/issue`, {
      ...choice,
      commandId: randomUUID(),
      expectVersion,
      medicationLineIds: lines.map((l) => l.id),
    });
  expect((await issue(2)).status).toBe(409);
  const [met] = lines;
  const reason = { expectVersion: 2, reason: SECRETS.reason, seen };
  const acknowledgement = `${rx}/lines/${met?.id ?? ''}/acknowledgement`;
  expect((await send('PUT', acknowledgement, reason)).status).toBe(200);
  // The issue fails with the whole page among its values.
  await db.execute(sql`alter table clinical_document add constraint refused check (year < 0)`);
  expect((await issue(3)).status).toBe(500);
  await db.execute(sql`alter table clinical_document drop constraint refused`);
  const head = await issue(3);
  expect(head.status).toBe(200);
  const document = `/clinical/documents/${head.body.id ?? ''}`;
  expect((await send('GET', document)).status).toBe(200);
  // A-08-04: printed, listed by the patient's name, its copy made and refused by the missing store.
  const command = () => ({ commandId: randomUUID() });
  expect((await send('POST', `${document}/prints`, command())).status).toBe(200);
  await db.execute(
    sql`alter table document_print add constraint refused check (mark = 'x') not valid`,
  );
  expect((await send('POST', `${document}/prints`, command())).status).toBe(500);
  await db.execute(sql`alter table document_print drop constraint refused`);
  const list = { query: SECRETS.given, doctorId: null, state: null };
  expect((await send('POST', '/clinical/documents/today', list)).status).toBe(200);
  expect((await send('GET', `${document}/file`)).status).toBe(409);
  await w.world.app.app.get(DocumentPdfs).settled();
  expect(service.pages.at(-1)).toContain(SECRETS.drug);
  expect((await send('GET', `/clinical/patients/${patientId}/last-prescription`)).status).toBe(200);
  const cancel = {
    commandId: randomUUID(),
    reasonKey: 'other',
    note: SECRETS.cancelNote,
    endMedications: true,
    replace: true,
  };
  expect((await send('POST', `${document}/cancel`, cancel)).status).toBe(200);
  expect((await send('GET', `${document}/file`)).status).toBe(200);
  expect((await send('POST', `${document}/recovered`, command())).status).toBe(200);
  const template = () => ({
    commandId: randomUUID(),
    name: SECRETS.template,
    lines: unnamed(lines),
  });
  expect((await send('POST', '/me/prescription-templates', template())).status).toBe(200);
  expect((await send('POST', '/me/prescription-templates', template())).status).toBe(409);
  await flushErrors(2000);
}, 180_000);

afterAll(async () => {
  await stopErrorReporting();
  await w.world.app.app.close();
  await service.stop();
  await test.telemetry.shutdown();
});

it('nothing a prescription says leaves its own tables', async () => {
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
      expect(text.toLowerCase().includes(secret), `${what} in ${place}`).toBe(false);
    }
  }
  // They are where they belong.
  const [issued] = await db.select().from(clinicalDocument);
  expect(JSON.stringify(issued?.content)).toContain(SECRETS.drug);
});
