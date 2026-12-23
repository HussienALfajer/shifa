// Spec A-07 criteria 28, 63 (slice A-07-02): a note's text, reception's reason and the chart's name
// go through a visit's opening, saves (one stale, one with an unknown section, one too long, one
// replayed, two that fail in the database) and reads; then appear nowhere but in the visit's own tables: not in local logs,
// exported spans or log records, error events, audit rows, kept commands or realtime signals.
import { randomUUID } from 'node:crypto';
import { JsonLogsSerializer, JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { auditEvent, clinicalCommand, realtimeOutbox, visitSection } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  flushErrors,
  startErrorReporting,
  stopErrorReporting,
} from '../../src/telemetry/errors.ts';
import { enableList, problemOn } from '../clinical/diagnoses-support.ts';
import { openOf, saveOf, section, visited, visitOf } from '../clinical/support.ts';
import { registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { type ErrorSink, errorSink, TEST_DSN } from './error-sink.ts';
import { listen, startTestTelemetry, type TestTelemetry } from './support.ts';

const GIVEN = 'ميساء';
const FAMILY = 'الشماع';
const COMPLAINT = 'ألم حاد في الفك الأيسر بعد الطعام';
const REPLACED = 'اشتباه خراج حول الذروة';
const STALE = 'نص قديم لم يعد صالحًا';
const REFUSED = 'نص في قسم غير معروف';
const REPLAYED = 'فحص أُرسل مرتين للحفظ';
const FAILED = 'خطة لم تصل إلى القاعدة';
/** Weights no other number of the run looks like. */
const WEIGHT = '187.3';
const CORRECTED = '178.3';
const IMPLAUSIBLE = '91873';
const FAILED_WEIGHT = '243.7';
const DIAGNOSIS = 'خراج ذروي في الرحى الثانية';
const FAILED_DIAGNOSIS = 'تشخيص لم يصل إلى القاعدة';
const RESOLVED = 'زال الألم بعد العلاج';
const AGENT = 'صبغة التباين اليودية';
const REACTION = 'تورم في الوجه واللسان';
const OTHER_REACTION = 'هبوط شديد في الضغط';
const DRUG = 'كاربامازيبين مديد';
const DOSE = 'نصف حبة قبل النوم';
const ENDED = 'أوقفه طبيب الأعصاب';
const FAILED_NOTE = 'عادة لم تصل إلى القاعدة';
const LABEL = 'مضمضة مالحة';
const PHRASE = 'مضمضة بماء مالح ثلاث مرات';
const OTHER_PHRASE = 'مضمضة بماء فاتر مرتين يومياً';
const FAILED_PHRASE = 'عبارة لم تصل إلى القاعدة';
const ADDENDUM = 'تبيّن لاحقاً كسر في الجذر الوحشي';
const OTHER_REASON = 'رسالة من طبيب الأشعة';
const FAILED_ADDENDUM = 'ملحق لم يصل إلى القاعدة';
const SECRETS = [
  ADDENDUM,
  OTHER_REASON,
  FAILED_ADDENDUM,
  LABEL,
  PHRASE,
  OTHER_PHRASE,
  FAILED_PHRASE,
  AGENT,
  REACTION,
  OTHER_REACTION,
  DRUG,
  DOSE,
  ENDED,
  FAILED_NOTE,
  GIVEN,
  FAMILY,
  COMPLAINT,
  REPLACED,
  STALE,
  REFUSED,
  REPLAYED,
  FAILED,
  DIAGNOSIS,
  FAILED_DIAGNOSIS,
  RESOLVED,
];
interface Row {
  id?: string;
}
/** Quoted, or in a list as a database error writes it; a duration may hold the same digits. */
const VALUE = new RegExp(
  `[",( ](${[WEIGHT, CORRECTED, IMPLAUSIBLE, FAILED_WEIGHT].map((v) => v.replace('.', '\\.')).join('|')})[\\\\",) ]`,
);

let test: TestTelemetry;
let errors: ErrorSink;
let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  test = startTestTelemetry();
  errors = errorSink();
  startErrorReporting({
    dsn: TEST_DSN,
    release: 'shifa-api@0.0.0-test',
    environment: 'test',
    transport: errors.transport,
  });
  w = await dayWorld(2026_12_74, { forwardLogs: true });
  doctor = await w.doctor();
  const chart = await registered(w.world, w.owner, { givenName: GIVEN, familyName: FAMILY });
  const visit = visited(
    await openOf(w, doctor.cookie, {
      patientId: chart.id,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  );
  // Over HTTP, so the server's own spans are recorded with the queries'.
  const base = await listen(w.world.app.app);
  const saveAs = async (commandId: string, ...sections: Parameters<typeof section>[]) => {
    const res = await fetch(`${base}/clinical/visits/${visit.id}/note`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: doctor.cookie },
      body: JSON.stringify({
        commandId,
        deviceTime: new Date().toISOString(),
        sections: sections.map((s) => section(...s)),
      }),
    });
    return res.status;
  };
  const save = (...sections: Parameters<typeof section>[]) => saveAs(randomUUID(), ...sections);
  // Each path below must really run.
  expect(await save(['chief_complaint', COMPLAINT], ['assessment', REPLACED])).toBe(200);
  expect(await save(['assessment', 'سليم', 1])).toBe(200);
  expect(await save(['chief_complaint', STALE])).toBe(409);
  expect(await save(['home_care', REFUSED])).toBe(400);
  expect(await save(['plan', REFUSED.repeat(300)])).toBe(400);
  const repeated = randomUUID();
  expect(await saveAs(repeated, ['examination', REPLAYED])).toBe(200);
  expect(await saveAs(repeated, ['examination', REPLAYED])).toBe(200);
  // The database fails in the middle of a save: its error would carry the statement's values.
  const db = superuserDb(workerDatabaseName());
  await db.execute(sql`alter table visit_section rename column text to text_away`);
  expect(await save(['plan', FAILED])).toBe(500);
  await db.execute(sql`alter table visit_section rename column text_away to text`);
  await db.execute(sql`alter table visit_section add constraint refused check (link_id <> 'plan')`);
  expect(await save(['plan', FAILED])).toBe(500);
  await db.execute(sql`alter table visit_section drop constraint refused`);
  // A-07-03: vitals recorded, corrected, refused as implausible, and failing in the database.
  const vitals = async (method: string, path: string, body: Record<string, unknown>) => {
    const now = new Date().toISOString();
    const target =
      method === 'POST' ? { deviceTime: now, patientId: chart.id, visitId: visit.id } : {};
    const res = await fetch(`${base}/clinical/vitals${path}`, {
      method,
      headers: { 'content-type': 'application/json', cookie: doctor.cookie },
      body: JSON.stringify({ commandId: randomUUID(), takenAt: now, ...target, ...body }),
    });
    return { status: res.status, body: (await res.json()) as { set?: { id: string } } };
  };
  const taken = await vitals('POST', '', { values: { weight: WEIGHT, temperature: '41.3' } });
  expect(taken.status).toBe(200);
  const correction = { expectVersion: 1, values: { weight: CORRECTED } };
  expect((await vitals('PUT', `/${taken.body.set?.id ?? ''}`, correction)).status).toBe(200);
  expect((await vitals('POST', '', { values: { weight: IMPLAUSIBLE } })).status).toBe(400);
  await db.execute(sql`alter table vital_set add constraint refused check (weight <> 243.7)`);
  expect((await vitals('POST', '', { values: { weight: FAILED_WEIGHT } })).status).toBe(500);
  await db.execute(sql`alter table vital_set drop constraint refused`);
  // A-07-04: a typed diagnosis added, repeated, refused twice, changed, kept as a favourite, failing
  // in the database, searched for and removed; a problem resolved with a note.
  const send = async (method: string, path: string, body?: Record<string, unknown>) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie: doctor.cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: res.status, id: res.status === 200 ? ((await res.json()) as Row).id : '' };
  };
  const path = `/clinical/visits/${visit.id}/diagnoses`;
  const diagnosis = (text: string) => ({
    commandId: randomUUID(),
    deviceTime: new Date().toISOString(),
    kind: 'free_text',
    text,
    certainty: 'confirmed',
  });
  const typedOnce = diagnosis(DIAGNOSIS);
  const added = await send('POST', path, typedOnce);
  expect([added.status, (await send('POST', path, typedOnce)).status]).toEqual([200, 200]);
  expect((await send('POST', path, diagnosis(DIAGNOSIS))).status).toBe(409);
  const row = `${path}/${added.id ?? ''}`;
  expect((await send('PATCH', row, { expectVersion: 1, laterality: 'left' })).status).toBe(200);
  expect((await send('PATCH', row, { expectVersion: 1, laterality: 'both' })).status).toBe(409);
  expect((await send('POST', '/me/diagnosis-favourites', { text: DIAGNOSIS })).status).toBe(200);
  await db.execute(sql`alter table visit_diagnosis add constraint refused check (version > 1)`);
  expect((await send('POST', path, diagnosis(FAILED_DIAGNOSIS))).status).toBe(500);
  await db.execute(sql`alter table visit_diagnosis drop constraint refused`);
  expect((await send('POST', '/clinical/diagnoses/search', { query: DIAGNOSIS })).status).toBe(409);
  await enableList('diagnoses', '2026.1');
  expect((await send('POST', '/clinical/diagnoses/search', { query: DIAGNOSIS })).status).toBe(200);
  expect((await send('GET', `/clinical/diagnoses/start?patientId=${chart.id}`)).status).toBe(200);
  expect((await send('DELETE', `${row}?expectVersion=2`)).status).toBe(204);
  const problem = await problemOn({
    tenantId: w.clinic.clinicId,
    patientId: chart.id,
    fromVisitId: visit.id,
  });
  const resolution = { expectVersion: 1, on: '2026-12-01', note: RESOLVED };
  expect((await send('POST', `/clinical/problems/${problem}/resolve`, resolution)).status).toBe(
    200,
  );
  // A-07-05: items added, one refused twice (its agent is there; a field of another type), one
  // changed, one ended with a reason, one failing in the database; then every read of the chart.
  const history = `/clinical/patients/${chart.id}/history`;
  const allergy = { type: 'allergy', agent: AGENT, reaction: REACTION, severity: 'severe' };
  const item = await send('POST', history, allergy);
  expect(item.status).toBe(200);
  expect((await send('POST', history, allergy)).status).toBe(409);
  expect((await send('POST', history, { type: 'family', agent: AGENT })).status).toBe(400);
  const changed = { expectVersion: 1, agent: AGENT, reaction: OTHER_REACTION };
  expect((await send('PATCH', `/clinical/history/${item.id ?? ''}`, changed)).status).toBe(200);
  const drug = await send('POST', history, { type: 'medication', name: DRUG, dose: DOSE });
  const end = { expectVersion: 1, on: '2026-12-01', reason: ENDED };
  expect((await send('POST', `/clinical/history/${drug.id ?? ''}/end`, end)).status).toBe(200);
  await db.execute(sql`alter table history_item add constraint refused check (type <> 'social')`);
  expect((await send('POST', history, { type: 'social', text: FAILED_NOTE })).status).toBe(500);
  await db.execute(sql`alter table history_item drop constraint refused`);
  for (const read of [
    history,
    `/clinical/history/${item.id ?? ''}/revisions`,
    `/clinical/patients/${chart.id}/alerts`,
    `/clinical/patients/${chart.id}/summary`,
    `/clinical/patients/${chart.id}/timeline`,
    `/clinical/visits/${visit.id}/brief`,
  ]) {
    expect((await send('GET', read)).status, read).toBe(200);
  }
  expect((await visitOf(w, doctor.cookie, visit.id)).statusCode).toBe(200);
  // A-07-06: a doctor's phrase added, refused twice, changed, used, failing in the database,
  // deleted and restored; a section copied from the visit once signed, right and wrong.
  const phrase = { linkId: 'plan', label: LABEL, text: PHRASE };
  const own = await send('POST', '/me/phrases', phrase);
  expect(own.status).toBe(200);
  expect((await send('POST', '/me/phrases', phrase)).status).toBe(409);
  expect((await send('POST', '/me/phrases', { ...phrase, linkId: 'x' })).status).toBe(400);
  const mine = `/me/phrases/${own.id ?? ''}`;
  expect((await send('PATCH', mine, { expectVersion: 1, text: OTHER_PHRASE })).status).toBe(200);
  expect((await send('POST', `${mine}/used`, { commandId: randomUUID() })).status).toBe(204);
  await db.execute(
    sql`alter table doctor_phrase add constraint refused check (link_id <> 'assessment')`,
  );
  const failing = { linkId: 'assessment', text: FAILED_PHRASE };
  expect((await send('POST', '/me/phrases', failing)).status).toBe(500);
  await db.execute(sql`alter table doctor_phrase drop constraint refused`);
  expect((await send('DELETE', mine)).status).toBe(204);
  expect((await send('POST', `${mine}/restore`)).status).toBe(200);
  // A-07-07: the visit signed with all it holds; an addendum written, refused twice, failing in the
  // database; then the visit with it, and the lists. The world's clock stands still, and only a
  // visit written earlier is a previous one, so this one is moved back while it is a draft.
  await db.execute(
    sql`update visit set created_at = created_at - interval '1 day' where id = ${visit.id}`,
  );
  const sign = `/clinical/visits/${visit.id}/sign`;
  const { version, servicesVersion: expectServices } = visited(
    await visitOf(w, doctor.cookie, visit.id),
  );
  expect((await send('POST', sign, { expectVersion: 1, expectServices })).status).toBe(409);
  expect((await send('POST', sign, { expectVersion: version, expectServices })).status).toBe(200);
  const addenda = `/clinical/visits/${visit.id}/addenda`;
  const addendum = { reason: 'other', otherReason: OTHER_REASON, text: ADDENDUM };
  const write = (body: object) =>
    send('POST', addenda, { commandId: randomUUID(), ...addendum, ...body });
  expect((await write({})).status).toBe(200);
  expect((await write({ linkId: 'none' })).status).toBe(400);
  expect((await write({ reason: 'result' })).status).toBe(400);
  await db.execute(
    sql`alter table visit_addendum add constraint refused check (link_id <> 'assessment')`,
  );
  expect((await write({ linkId: 'assessment', text: FAILED_ADDENDUM })).status).toBe(500);
  await db.execute(sql`alter table visit_addendum drop constraint refused`);
  expect((await visitOf(w, doctor.cookie, visit.id)).statusCode).toBe(200);
  expect((await send('GET', '/clinical/visits/unsigned')).status).toBe(200);
  const next = visited(
    await openOf(w, doctor.cookie, {
      patientId: chart.id,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  );
  const examination = `/clinical/visits/${next.id}/previous-section/examination`;
  expect((await send('GET', examination)).status).toBe(200);
  const copy = async (text: string) =>
    (await saveOf(w, doctor.cookie, next.id, [section('examination', text, 0, visit.id)]))
      .statusCode;
  expect([await copy(REFUSED), await copy(REPLAYED)]).toEqual([400, 200]);
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushErrors(2000);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
  await stopErrorReporting();
  await test.telemetry.shutdown();
});

describe('clinical leak test (A-07-02)', () => {
  it('no clinical text or name appears in logs, spans, errors, audit, commands or signals', async () => {
    const db = superuserDb(workerDatabaseName());
    const audit = await db.select().from(auditEvent);
    expect(audit.map((r) => r.event)).toEqual(
      expect.arrayContaining([
        'clinical.visit_opened',
        'clinical.note_saved',
        'clinical.visit_viewed',
        'clinical.vitals_recorded',
        'clinical.vitals_corrected',
        'clinical.diagnosis_added',
        'clinical.diagnosis_changed',
        'clinical.diagnosis_removed',
        'clinical.problem_resolved',
        'clinical.history_added',
        'clinical.history_changed',
        'clinical.history_ended',
        'clinical.chart_viewed',
        'clinical.visit_signed',
        'clinical.addendum_added',
      ]),
    );
    // The texts are where they belong, so the searches below look for what was really written.
    expect((await db.select().from(visitSection)).map((s) => s.text)).toContain(COMPLAINT);
    expect((await test.spans()).length).toBeGreaterThan(0);
    const decode = (bytes: Uint8Array | undefined) =>
      new TextDecoder().decode(bytes ?? new Uint8Array());
    const stores = {
      'local logs': w.world.app.logs.text(),
      'exported spans': decode(JsonTraceSerializer.serializeRequest(await test.spans())),
      'exported logs': decode(
        JsonLogsSerializer.serializeRequest(test.logExporter.getFinishedLogRecords()),
      ),
      'error events': errors.text(),
      'audit rows': JSON.stringify(audit),
      commands: JSON.stringify(await db.select().from(clinicalCommand)),
      signals: JSON.stringify(
        (await db.select().from(realtimeOutbox)).map((r) => [r.channel, r.payload]),
      ),
    };
    for (const [store, text] of Object.entries(stores)) {
      for (const secret of SECRETS) {
        expect(text.includes(secret), `${store} holds a clinical text or a name`).toBe(false);
      }
      expect(VALUE.test(text), `${store} holds a vital’s value`).toBe(false);
    }
  });
});
