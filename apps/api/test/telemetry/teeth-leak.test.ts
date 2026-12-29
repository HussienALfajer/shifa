// Spec B-01a criterion 3 and its rule on patient data (slice B-01-02): what is written on the dental
// chart (its items, words and reasons) goes through writes, refusals, repeats, a wrong body, a
// failure in the database and reads; then appears nowhere but in the chart's own table: not in
// local logs, exported spans or log records, error events, audit rows, kept commands or signals.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { auditEvent, clinicalCommand, realtimeOutbox, toothEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { signedNow } from '../clinical/signing-support.ts';
import { add, ask, dentalPack, dentist, draftOf, note } from '../clinical/teeth-support.ts';
import { merged } from '../patients/merge-support.ts';
import { type DayWorld, dayWorld } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const NOTE = 'حساسية عند المضغ من الجهة اليمنى';
const DIAGNOSIS = 'تموّت لب بعد رض قديم';
const DETAIL = 'حول حشوة منكسرة قديمة';
const REASON = 'طلبه المريض بعد نقاش';
const WRONG = 'سُجّل على السن المجاور';
const FAILED = 'ملاحظة لم تصل إلى القاعدة';
/** Keys no other part of the product uses. */
const ITEM = 'periapical_lesion';
const OTHER_ITEM = 'space_maintainer';
const CODE = 'pulp:pulp-necrosis';
const SECRETS = [NOTE, DIAGNOSIS, DETAIL, REASON, WRONG, FAILED, ITEM, OTHER_ITEM, CODE];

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
  w = await dayWorld(2027_01_05, { forwardLogs: true });
  const doctor = await dentist(w);
  await dentalPack(w, true);
  const { visitId, patientId } = await draftOf(w, doctor);
  // Over HTTP, so the server's own spans are recorded with the queries'.
  const base = await listen(w.world.app.app);
  const send = async (method: string, path: string, body?: object) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie: doctor.cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    return [res.status, res.ok ? (JSON.parse(text) as { refused?: object[] }).refused : null];
  };
  const write = (visit: string, ...commands: object[]) =>
    send('POST', `/clinical/visits/${visit}/teeth`, { commands });
  // Each path below must really run.
  const lesion = add(ITEM, 46);
  const filling = add('filling', 45, 0, { surfaces: ['O'], detailText: DETAIL });
  const extraction = add('extracted', 38, 0, { status: 'planned', reasonText: REASON });
  const diagnosis = { tooth: 44, diagnosisKind: 'pulp', text: DIAGNOSIS };
  const batch = [
    lesion.sent,
    filling.sent,
    extraction.sent,
    note(47, 0, NOTE).sent,
    ask('diagnosis', randomUUID(), 44, 0, diagnosis),
  ];
  expect(await write(visitId, ...batch)).toEqual([200, []]);
  expect(await write(visitId, ...batch)).toEqual([200, []]);
  const refused = [add(OTHER_ITEM, 11).sent, add(ITEM, 46).sent, note(47, 9, NOTE).sent];
  expect((await write(visitId, ...refused))[1]).toHaveLength(3);
  expect((await write(visitId, { ...lesion.sent, item: NOTE }))[0]).toBe(400);
  expect((await write(visitId, { ...note(47, 1, NOTE).sent, text: NOTE.repeat(20) }))[0]).toBe(400);
  // The database fails in the middle of a write: its error would carry the statement's values.
  const db = superuserDb(workerDatabaseName());
  await db.execute(sql`alter table tooth_event add constraint refused check (tooth <> 21)`);
  expect((await write(visitId, note(21, 0, FAILED).sent))[0]).toBe(500);
  await db.execute(sql`alter table tooth_event drop constraint refused`);
  expect((await send('GET', `/clinical/patients/${patientId}/teeth?visitId=${visitId}`))[0]).toBe(
    200,
  );
  const favourites = { adult: [ITEM], child: [OTHER_ITEM] };
  expect((await send('PUT', '/me/dental-favourites', favourites))[0]).toBe(200);
  await signedNow(w, doctor.cookie, visitId);
  const next = await draftOf(w, doctor, patientId);
  const wrong = ask('mark_wrong', lesion.recordId, 46, 1, { wrongReason: WRONG });
  expect(await write(next.visitId, wrong)).toEqual([200, []]);
  // B-01-03: one of the two set aside, a code of a hidden list, a merge and its answer.
  const [mine, aside] = [add(ITEM, 24), add(ITEM, 25)];
  expect(await write(next.visitId, mine.sent, aside.sent)).toEqual([200, []]);
  expect(await write(next.visitId, ask('set_aside', aside.recordId, 25, 1))).toEqual([200, []]);
  const picked = { tooth: 24, diagnosisCode: CODE, listVersion: '2026.1' };
  expect((await write(next.visitId, ask('diagnosis', randomUUID(), 24, 1, picked)))[1]).toEqual([
    expect.objectContaining({ code: 'unknown_diagnosis' }),
  ]);
  const left = await draftOf(w, doctor);
  expect(await write(left.visitId, add('crown', 24).sent)).toEqual([200, []]);
  await merged(w.world, w.owner, patientId, left.patientId);
  const answer = { tooth: 24, keep: [mine.recordId] };
  expect(await write(next.visitId, ask('settle', randomUUID(), 24, 2, answer))).toEqual([200, []]);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('dental chart leak test (B-01-02)', () => {
  it('no item, word or reason appears in logs, spans, errors, audit, commands or signals', async () => {
    const db = superuserDb(workerDatabaseName());
    const audit = await db.select().from(auditEvent);
    expect(audit.map((r) => r.event)).toEqual(
      expect.arrayContaining([
        'dental.chart_viewed',
        'dental.chart_written',
        'dental.chart_merged',
      ]),
    );
    // They are where they belong, so the searches below look for what was really written.
    const rows = JSON.stringify(await db.select().from(toothEvent));
    for (const text of [NOTE, DIAGNOSIS, DETAIL, REASON, WRONG, ITEM]) expect(rows).toContain(text);
    const decode = (bytes: Uint8Array | undefined) =>
      new TextDecoder().decode(bytes ?? new Uint8Array());
    const spans = await test.spans();
    expect(spans.some((s) => s.name.startsWith('pg.query:INSERT'))).toBe(true);
    expect(errors.text()).toContain('/clinical/visits/:id/teeth');
    const signals = (await db.select().from(realtimeOutbox)).map((r) => [r.channel, r.payload]);
    const commands = await db.select().from(clinicalCommand);
    const stores = {
      'local logs': w.world.app.logs.text(),
      'exported spans': decode(JsonTraceSerializer.serializeRequest(spans)),
      'exported logs': decode(
        JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords()),
      ),
      'error events': errors.text(),
      'audit rows': JSON.stringify(audit),
      commands: JSON.stringify(commands),
      signals: JSON.stringify(signals),
    };
    for (const [store, text] of Object.entries(stores)) {
      for (const secret of SECRETS) {
        expect(text.includes(secret), `${store} holds something of the dental chart`).toBe(false);
      }
    }
    // Nor does a tooth: the rows of the audit and the signals name ids, versions and counts only.
    const dental = audit.filter((r) => r.event.startsWith('dental.'));
    for (const text of [JSON.stringify(dental.map((r) => r.data)), JSON.stringify(signals)]) {
      expect(text).not.toMatch(/"(tooth|teeth|area)"/);
    }
  });
});
