// Spec B-02a's rule on patient data (slice B-02-02): the words, treatments, prices, names and
// signature of a dental plan go through writes, refusals, repeats, a failure in the database, its
// paper and reads; then appear nowhere but in the plan's own tables and its paper: not in local
// logs, exported spans or log records, error events, audit rows, kept commands or signals.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { DentalPlan } from '@shifa/contracts';
import { auditEvent, clinicalCommand, dentalAnswer, dentalPlan, realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import {
  item,
  mouthWith,
  type PlanWorld,
  planned,
  planWorld,
  SIGNED,
  saving,
  savingItems,
  seenOf,
  setPrice,
} from '../dental-plans/support.ts';
import { DAY } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const NAME = 'ابتسامة قبل العرس';
const PHASE = 'بعد عودته من السفر';
const REASON = 'اختلف مع زوجته على الثمن';
const GUARDIAN = 'وليّ لا يذكره غير هذا';
const FAILED = 'اسم خطة لم يصل إلى القاعدة';
/** What the patient reads of the root canal, and a price nothing else has. */
const PLAIN = 'سحب عصب';
const PRICE = '76543100';
const POINTS = '431,97,163';
/** Written where a number belongs. */
const TYPED = 'مريض تجريبي';
const SECRETS = [TYPED, NAME, PHASE, REASON, GUARDIAN, FAILED, PLAIN, PRICE, 'root_canal', POINTS];

let test: TestTelemetry;
let errors: ErrorSink;
let garage: TestGarage;
let w: PlanWorld;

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
  w = await planWorld(2030_01_07, { forwardLogs: true, storage: garage.config });
  expect((await setPrice(w, 'root_molar', PRICE)).statusCode).toBe(200);
  const root = planned('root_canal', 36);
  const patientId = await mouthWith(w, [root]);
  // Over HTTP, so the server's own spans are recorded with the queries'.
  const base = await listen(w.world.app.app);
  const send = async (method: string, path: string, body?: object, cookie = w.dentist.cookie) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    return { status: res.status, text, plan: () => DentalPlan.parse(JSON.parse(text)) };
  };
  const plans = `/clinical/patients/${patientId}/plans`;
  const records = [{ recordIds: [root.recordId], serviceId: w.service.root_molar }];
  const make = { commandId: randomUUID(), name: NAME, branchId: w.clinic.branchId, records };
  const db = superuserDb(workerDatabaseName());

  // Each path below must really run.
  await db.execute(
    sql.raw(`alter table dental_plan add constraint refused check (name <> '${FAILED}')`),
  );
  const failing = { ...make, commandId: randomUUID(), name: FAILED };
  expect((await send('POST', plans, failing)).status).toBe(500);
  await db.execute(sql`alter table dental_plan drop constraint refused`);
  const first = await send('POST', plans, make);
  expect(first.status).toBe(201);
  expect((await send('POST', plans, make)).status).toBe(201);
  expect((await send('POST', plans, { ...make, commandId: randomUUID() })).status).toBe(409);
  const path = `/clinical/plans/${first.plan().id}`;
  const body = saving(first.plan(), { phases: [{ name: PHASE, was: null }] });
  const [asked] = body.items;
  for (const kind of ['amount', 'percent']) {
    const wrong = { discount: { kind, value: TYPED } };
    const items = [{ ...asked, ...wrong }];
    const totalDiscounts = [{ currency: 'SYP', ...wrong.discount }];
    expect((await send('PUT', path, { ...body, items })).status).toBe(400);
    expect((await send('PUT', path, { ...body, totalDiscounts })).status).toBe(400);
  }
  expect((await send('PUT', path, { ...body, name: NAME.repeat(9) })).status).toBe(400);
  const draft = (await send('PUT', path, body)).plan();
  expect((await send('PUT', path, { ...body, commandId: randomUUID() })).status).toBe(409);
  expect((await send('GET', `${path}/paper`)).status).toBe(200);
  const offer = {
    ...{ commandId: randomUUID(), expectVersion: draft.version },
    ...{ validUntil: addDays(DAY, 7), seen: seenOf(draft) },
  };
  const unseen = { ...offer, commandId: randomUUID(), seen: [] };
  expect((await send('POST', `${path}/offer`, unseen)).status).toBe(409);
  const offered = (await send('POST', `${path}/offer`, offer)).plan();
  const answers = `/billing/plans/${offered.id}/answers`;
  const answer = {
    ...{ commandId: randomUUID(), offerNumber: offered.offer?.number, answersVersion: 0 },
    items: [{ id: item(offered).id, answer: 'yes' }],
    ...{ how: 'signed', guardian: { name: GUARDIAN, relation: 'mother' } },
    signature: { strokes: [{ points: [20, 20, 431, 97, 163, 40] }] },
  };
  for (let i = 0; i < 2; i += 1) {
    expect((await send('POST', answers, answer, w.desk.cookie)).status).toBe(200);
  }
  const late = { ...answer, ...SIGNED, commandId: randomUUID() };
  expect((await send('POST', answers, late, w.desk.cookie)).status).toBe(409);
  expect((await send('GET', plans)).status).toBe(200);
  const paper = `/clinical/documents/${offered.offer?.documentId ?? ''}`;
  expect((await send('GET', paper, undefined, w.desk.cookie)).status).toBe(200);
  const print = { commandId: randomUUID() };
  expect((await send('POST', `${paper}/prints`, print, w.desk.cookie)).status).toBe(200);
  expect(savingItems(offered)).toHaveLength(1);
  const stop = { commandId: randomUUID(), expectVersion: 4, reason: REASON };
  expect((await send('POST', `${path}/stop`, stop)).status).toBe(200);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('dental plans leak test (B-02-02)', () => {
  it('no word, treatment, price, name or stroke is in logs, spans, errors, audit, commands or signals', async () => {
    const db = superuserDb(workerDatabaseName());
    const audit = await db.select().from(auditEvent);
    expect(audit.map((r) => r.event)).toEqual(
      expect.arrayContaining([
        'dental.plan_created',
        'dental.plan_saved',
        'dental.plan_offered',
        'dental.plan_answered',
        'dental.plan_stopped',
      ]),
    );
    // They are where they belong, so the searches below look for what was really written.
    const [plan] = await db.select().from(dentalPlan);
    const [answer] = await db.select().from(dentalAnswer);
    expect([plan?.name, plan?.stopReason, answer?.guardianName]).toEqual([NAME, REASON, GUARDIAN]);
    const decode = (bytes: Uint8Array | undefined) =>
      new TextDecoder().decode(bytes ?? new Uint8Array());
    const spans = await test.spans();
    expect(spans.some((s) => s.name.startsWith('pg.query:INSERT'))).toBe(true);
    expect(errors.text()).toContain('/clinical/patients/:id/plans');
    const signals = (await db.select().from(realtimeOutbox)).map((r) => [r.channel, r.payload]);
    const stores = {
      'local logs': w.world.app.logs.text(),
      'exported spans': decode(JsonTraceSerializer.serializeRequest(spans)),
      'exported logs': decode(
        JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords()),
      ),
      'error events': errors.text(),
      'audit rows': JSON.stringify(audit),
      commands: JSON.stringify(await db.select().from(clinicalCommand)),
      signals: JSON.stringify(signals),
    };
    for (const [store, text] of Object.entries(stores)) {
      for (const secret of SECRETS) {
        expect(text.includes(secret), `${store} holds something of a dental plan`).toBe(false);
      }
    }
    const dental = audit.filter((r) => r.event.startsWith('dental.plan'));
    expect(JSON.stringify(dental.map((r) => r.data))).not.toMatch(/"(tooth|teeth|net|minor|name)"/);
  });
});
