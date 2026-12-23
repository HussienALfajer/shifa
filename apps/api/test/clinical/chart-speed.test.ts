// OD-244, invariant 8 (slice A-07-05): a chart with ten years of visits opens within 1 s at p95 on
// the server. 500 visits (one a week), each with a set of vitals and two diagnoses, 40 items of
// history and 20 problems; what the chart's page asks at once (chips, cards, the first page of the
// timeline) is timed together, and a page deep in the timeline and a visit beside it on their own.
// The rows are copied in bulk as the superuser from ones the API wrote.
import { performance } from 'node:perf_hooks';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { addOf, listed, problemOn, typed } from './diagnoses-support.ts';
import {
  addItemOf,
  alertsOf,
  itemOn,
  summary,
  summaryOf,
  timeline,
  timelineOf,
} from './history-support.ts';
import { openOf, visited, visitOf } from './support.ts';

const VISITS = 500;
const RUNS = 40;
const P95_MS = 1_000;

let w: DayWorld;
let doctor: Member;
let patientId: string;
let visitId: string;

const su = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await dayWorld(2026_12_95);
  doctor = await w.doctor();
  patientId = await chartId(w.world, w.clinic);
  visitId = visited(
    await openOf(w, doctor.cookie, {
      patientId,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  ).id;
  const now = w.clock.now().toISOString();
  const taken = { commandId: crypto.randomUUID(), deviceTime: now, takenAt: now };
  const values = { pulse: '72', weight: '70', height: '170', temperature: '37' };
  const target = { patientId, visitId, values };
  await post(w.world.app, '/clinical/vitals', { ...taken, ...target }, doctor.cookie);
  await addOf(w, doctor.cookie, visitId, listed('J45.9'));
  await addOf(w, doctor.cookie, visitId, typed('زكام'));
  await addItemOf(w, doctor.cookie, patientId, { type: 'allergy', agent: 'البيض' });
  for (let n = 0; n < 40; n += 1) {
    const fields = { text: `ملاحظة ${String(n)}` };
    await itemOn({ tenantId: w.clinic.clinicId, patientId, type: 'social', fields });
  }
  await su().execute(sql`
    insert into visit select (jsonb_populate_record(v, jsonb_build_object('id', uuidv7(),
      'created_at', v.created_at - n * interval '7 days'))).*
    from visit v, generate_series(1, ${VISITS - 1}) n where v.id = ${visitId}::uuid`);
  await su().execute(sql`
    insert into vital_set select (jsonb_populate_record(s, jsonb_build_object('id', uuidv7(),
      'visit_id', v.id, 'taken_at', v.created_at))).*
    from vital_set s, visit v
    where s.visit_id = ${visitId}::uuid and v.patient_id = ${patientId}::uuid and v.id <> s.visit_id`);
  await su().execute(sql`
    insert into visit_diagnosis select (jsonb_populate_record(d, jsonb_build_object('id', uuidv7(),
      'visit_id', v.id))).*
    from visit_diagnosis d, visit v
    where d.visit_id = ${visitId}::uuid and v.patient_id = ${patientId}::uuid and v.id <> d.visit_id`);
  await su().execute(sql`
    update visit set state = 'signed', signed_at = created_at, signed_by = created_by
    where patient_id = ${patientId}::uuid and id <> ${visitId}::uuid`);
  for (let n = 0; n < 20; n += 1) {
    const from = { tenantId: w.clinic.clinicId, patientId, fromVisitId: visitId };
    const named = { kind: 'free_text' as const, code: null, listVersion: null };
    await problemOn({ ...from, ...named, text: `مشكلة ${String(n)}` });
  }
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

async function p95(run: () => Promise<{ statusCode: number }[]>): Promise<number> {
  const times: number[] = [];
  for (let i = 0; i < RUNS; i += 1) {
    const at = performance.now();
    const answers = await run();
    times.push(performance.now() - at);
    expect(answers.every((a) => a.statusCode === 200)).toBe(true);
  }
  times.sort((a, b) => a - b);
  return Math.round(times[Math.ceil(times.length * 0.95) - 1] ?? Number.POSITIVE_INFINITY);
}

describe('a chart with ten years of visits (OD-244)', () => {
  it('opens within 1 s at p95, and so do a page deep in it and a visit beside it', async () => {
    const { cookie } = doctor;
    // The rows are really there: the timeline ends after them all.
    let next: string | null = '';
    let deep = '';
    let count = 0;
    while (next !== null) {
      const query: string = next === '' ? '' : `?before=${next}`;
      const page = timeline(await timelineOf(w, cookie, patientId, query));
      count += page.items.length;
      if (page.next !== null) deep = page.next;
      next = page.next;
    }
    expect(count).toBe(VISITS);
    const cards = summary(await summaryOf(w, cookie, patientId));
    expect([cards.problems.length, cards.vitalsTrend[0]?.points.length]).toEqual([20, 10]);

    const opening = await p95(() =>
      Promise.all([
        alertsOf(w, cookie, patientId),
        summaryOf(w, cookie, patientId),
        timelineOf(w, cookie, patientId),
      ]),
    );
    const page = await p95(async () => [await timelineOf(w, cookie, patientId, `?before=${deep}`)]);
    const visit = await p95(async () => [await visitOf(w, cookie, visitId)]);
    process.stdout.write(
      `chart speed, p95: opening ${String(opening)} ms, a deep page ${String(page)} ms, ` +
        `a visit ${String(visit)} ms\n`,
    );
    for (const ms of [opening, page, visit]) expect(ms).toBeLessThan(P95_MS);
  }, 120_000);
});
