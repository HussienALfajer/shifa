// Spec A-07 criteria 15, 16, 33, 35, 48 (slice A-07-05; contract rows «ملف المريض · السجل
// السريري»): the chips by severity, a pregnancy's until its date, and what is known of allergies;
// the cards; the vitals trend with the range now; the timeline by page, type and doctor; a visit in
// its row; and the same chips with «من الملف» beside a visit's note.

import { visit, vitalSet } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { chartId } from '../appointments/support.ts';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { addOf, enableList, listed, problemOn, typed } from './diagnoses-support.ts';
import {
  addItemOf,
  alerts,
  alertsOf,
  brief,
  briefOf,
  item,
  itemOn,
  reviewOf,
  stateNoneOf,
  summary,
  summaryOf,
  timeline,
  timelineOf,
  todayOf,
} from './history-support.ts';
import {
  clinicalAudit,
  noted,
  openOf,
  saveOf,
  section,
  signDirectly,
  visited,
  visitOf,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_92);
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  await enableList('diagnoses', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const db = () => superuserDb(workerDatabaseName());
const newChart = () => chartId(w.world, w.clinic);
const add = async (chart: string, body: Record<string, unknown>) =>
  item(await addItemOf(w, doctor.cookie, chart, body));
const chips = async (chart: string) =>
  alerts(await alertsOf(w, assistant.cookie, chart)).alerts.map((a) => [
    a.kind,
    a.severity,
    a.label,
    a.detail,
  ]);
const open = async (patientId: string, m = doctor) =>
  visited(
    await openOf(w, m.cookie, { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId }),
  );
/** A visit that was opened at `at`. */
async function openedAt(patientId: string, at: string, m = doctor) {
  const v = await open(patientId, m);
  await db()
    .update(visit)
    .set({ createdAt: new Date(at) })
    .where(eq(visit.id, v.id));
  return v.id;
}
async function measured(patientId: string, visitId: string, values: object, takenAt?: string) {
  const now = w.clock.now().toISOString();
  const res = await post(
    w.world.app,
    '/clinical/vitals',
    { commandId: crypto.randomUUID(), deviceTime: now, takenAt: now, patientId, visitId, values },
    doctor.cookie,
  );
  if (res.statusCode !== 200) throw new Error(res.body);
  const { set } = res.json<{ set: { id: string } }>();
  if (takenAt) {
    await db()
      .update(vitalSet)
      .set({ takenAt: new Date(takenAt) })
      .where(eq(vitalSet.id, set.id));
  }
}

describe('the alert chips (criteria 15, 33)', () => {
  it('say nothing was recorded of allergies, then that none is known', async () => {
    const chart = await newChart();
    expect(await chips(chart)).toEqual([['allergy_not_recorded', 'none', null, null]]);
    await stateNoneOf(w, doctor.cookie, chart);
    const { patient, alerts: stated } = alerts(await alertsOf(w, doctor.cookie, chart));
    expect(patient).toMatchObject({ id: chart, mergedInto: null });
    expect(stated).toMatchObject([
      { kind: 'no_known_allergy', severity: 'none', label: null, source: 'clinic' },
    ]);
    expect(stated[0]?.historyItemId).not.toBeNull();
  });

  it('come critical first: a severe allergy alone is critical', async () => {
    const chart = await newChart();
    const today = todayOf(w);
    await add(chart, { type: 'social', text: 'لا يسمع جيداً', flagged: true });
    await add(chart, { type: 'family', text: 'سكري' });
    await add(chart, { type: 'pregnancy', expectedDate: today });
    await add(chart, { type: 'chronic', code: 'I10', listVersion: '2026.1' });
    await add(chart, { type: 'medication', name: 'وارفارين', anticoagulant: true });
    await add(chart, { type: 'medication', name: 'فيتامين' });
    await add(chart, { type: 'allergy', agent: 'الغبار', severity: 'mild' });
    await add(chart, { type: 'allergy', agent: 'البنسلين', reaction: 'صدمة', severity: 'severe' });
    const [first, ...rest] = await chips(chart);
    expect(first).toEqual(['allergy', 'critical', 'البنسلين', 'صدمة']);
    expect(rest).toEqual([
      ['allergy', 'warning', 'الغبار', null],
      ['anticoagulant', 'warning', 'وارفارين', null],
      ['chronic', 'warning', expect.stringContaining('ضغط'), null],
      ['flagged', 'info', 'لا يسمع جيداً', null],
      ['pregnancy', 'info', null, today],
    ]);
  });

  it('drop a pregnancy the day after its expected date, and what was ended', async () => {
    const chart = await newChart();
    const base = { tenantId: w.clinic.clinicId, patientId: chart };
    const past = addDays(todayOf(w), -1);
    await itemOn({ ...base, type: 'pregnancy', fields: { expectedDate: past } });
    await itemOn({
      ...base,
      type: 'chronic',
      fields: { text: 'فقر دم' },
      endedOn: past,
      endedBy: doctor.userId,
      endedAt: w.clock.now(),
      endedReason: 'شُفي',
    });
    expect(await chips(chart)).toEqual([['allergy_not_recorded', 'none', null, null]]);
  });
});

describe('the cards (criteria 16, 48)', () => {
  it('are empty for a new chart', async () => {
    expect(summary(await summaryOf(w, doctor.cookie, await newChart()))).toEqual({
      problems: [],
      medications: [],
      lastVisits: [],
      vitalsTrend: [],
      reviewedHistory: null,
      allowed: ['edit_history', 'mark_reviewed', 'resolve_problem', 'attach'],
      teeth: null,
    });
  });

  it('show active problems, current medications, the last three visits and the review', async () => {
    const chart = await newChart();
    const ids: string[] = [];
    for (const day of ['01', '02', '03', '04']) {
      ids.push(await openedAt(chart, `2026-10-${day}T09:00:00.000Z`));
    }
    const last = ids[3] ?? '';
    await addOf(w, doctor.cookie, last, listed('J45.9'));
    await addOf(w, doctor.cookie, last, typed('زكام'));
    const from = { tenantId: w.clinic.clinicId, patientId: chart, fromVisitId: last };
    const problem = await problemOn(from);
    await problemOn({
      ...from,
      resolvedOn: '2026-12-05',
      resolvedBy: doctor.userId,
      resolvedAt: new Date(),
    });
    await add(chart, { type: 'medication', name: 'ميتفورمين', dose: '500' });
    await reviewOf(w, assistant.cookie, chart);
    const body = summary(await summaryOf(w, assistant.cookie, chart));
    expect(body.problems.map((p) => p.id)).toEqual([problem]);
    expect(body.medications).toMatchObject([
      { name: 'ميتفورمين', dose: '500', anticoagulant: false, source: 'clinic' },
    ]);
    expect(body.lastVisits.map((v) => v.visitId)).toEqual(ids.slice(1).reverse());
    expect(body.lastVisits[0]).toMatchObject({
      at: '2026-10-04T09:00:00.000Z',
      doctorMemberId: doctor.membershipId,
      state: 'draft',
      hasAddenda: false,
      diagnosisLabel: 'الربو',
      diagnosisCount: 2,
      fromFileNumber: null,
    });
    expect(body.reviewedHistory?.on).toBe(todayOf(w));
    expect(body.allowed).toEqual(['edit_history', 'mark_reviewed', 'attach']);
    const rows = await clinicalAudit(w.clinic.clinicId, 'clinical.chart_viewed');
    expect(rows.at(-1)).toMatchObject({ actorId: assistant.userId, targetId: chart });
    expect(rows.at(-1)?.data).toMatchObject({ part: 'summary', roles: ['assistant'] });
  });

  it('follow each vital’s last ten readings, oldest first, with the range now', async () => {
    const chart = await newChart();
    const { id } = await open(chart);
    for (let n = 1; n <= 12; n += 1) {
      const at = `2026-11-${String(n).padStart(2, '0')}T08:00:00.000Z`;
      await measured(chart, id, { pulse: String(60 + n) }, at);
    }
    await measured(chart, id, { weight: '70.5', height: '170' });
    const { vitalsTrend } = summary(await summaryOf(w, doctor.cookie, chart));
    expect(vitalsTrend.map((t) => t.vital)).toEqual(['pulse', 'weight', 'height', 'bmi']);
    const [pulse, weight] = vitalsTrend;
    expect(pulse?.points.map((p) => p.value)).toEqual(
      Array.from({ length: 10 }, (_, i) => String(63 + i)),
    );
    expect(pulse?.points[0]).toMatchObject({ takenAt: '2026-11-03T08:00:00.000Z', mark: 'normal' });
    expect([pulse?.low, pulse?.high]).toEqual(['60', '100']);
    expect(weight).toMatchObject({
      points: [{ value: '70.5', mark: null }],
      low: null,
      high: null,
    });
  });
});

describe('the timeline (criterion 16)', () => {
  it('pages newest first and is filtered by doctor and type', async () => {
    const chart = await newChart();
    const ids: string[] = [];
    // Two at one moment: a page boundary between them loses neither.
    for (let n = 0; n < 22; n += 1) {
      const day = String(1 + Math.floor(n / 2)).padStart(2, '0');
      const by = n === 5 ? other : doctor;
      ids.push(await openedAt(chart, `2026-09-${day}T09:00:00.000Z`, by));
    }
    const page = async (query = '') => timeline(await timelineOf(w, doctor.cookie, chart, query));
    const first = await page();
    expect(first.items).toHaveLength(20);
    expect(first.doctors.map((d) => d.memberId).sort()).toEqual(
      [doctor.membershipId, other.membershipId].sort(),
    );
    expect(first.next).not.toBeNull();
    const second = await page(`?before=${first.next ?? ''}`);
    expect(second.items).toHaveLength(2);
    expect(second.next).toBeNull();
    const all = [...first.items, ...second.items];
    expect(new Set(all.map((i) => i.visit?.visitId))).toEqual(new Set(ids));
    expect(all.map((i) => i.at)).toEqual(
      all
        .map((i) => i.at)
        .sort()
        .reverse(),
    );
    const theirs = await page(`?doctorId=${other.membershipId}`);
    expect(theirs.items.map((i) => i.visit?.visitId)).toEqual([ids[5]]);
    expect(theirs.doctors).toHaveLength(2);
    expect((await page('?type=visits')).items).toHaveLength(20);
    expect(await page('?type=files')).toMatchObject({ items: [], next: null });
    const id = ids[0] ?? '';
    for (const before of [
      '2026',
      `2026-13-01T00:00:00.000Z_${id}`,
      `2026-12-01T00:00:00.000Z_${'-'.repeat(36)}`,
    ]) {
      const res = await timelineOf(w, doctor.cookie, chart, `?before=${before}`);
      expect(res.statusCode, before).toBe(400);
    }
  });

  it('opens a visit in its row, audited as a view of it (criterion 48)', async () => {
    const chart = await newChart();
    const { id } = await open(chart);
    noted(
      await saveOf(w, doctor.cookie, id, [
        section('chief_complaint', 'سعال منذ يومين'),
        section('plan', 'راحة'),
      ]),
    );
    await addOf(w, doctor.cookie, id, typed('التهاب قصبات'));
    await measured(chart, id, { pulse: '70' }, '2026-12-01T08:00:00.000Z');
    await measured(chart, id, { pulse: '88' });
    const body = brief(await briefOf(w, assistant.cookie, id));
    expect(body).toMatchObject({
      visitId: id,
      chiefComplaint: 'سعال منذ يومين',
      diagnoses: ['التهاب قصبات'],
      vitals: { values: { pulse: '88' } },
    });
    const rows = await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed');
    expect(rows.at(-1)).toMatchObject({ actorId: assistant.userId, targetId: chart });
    expect(rows.at(-1)?.data).toMatchObject({ visitId: id });
  });
});

describe('a visit beside the chart («من الملف», criterion 35)', () => {
  it('carries the chips, the active history and the last signed visit before it', async () => {
    const chart = await newChart();
    const signed = await openedAt(chart, '2026-08-01T09:00:00.000Z');
    await signDirectly(signed);
    await openedAt(chart, '2026-08-02T09:00:00.000Z');
    const { id } = await open(chart);
    await add(chart, { type: 'allergy', agent: 'البيض', severity: 'severe' });
    await add(chart, { type: 'chronic', text: 'صداع مزمن', sinceYear: 2020 });
    await add(chart, { type: 'medication', name: 'أسبرين', anticoagulant: true });
    const body = visited(await visitOf(w, doctor.cookie, id));
    expect(body.alerts.map((a) => a.kind)).toEqual(['allergy', 'anticoagulant', 'chronic']);
    expect(body.summary).toMatchObject({
      allergies: [{ agent: 'البيض', reaction: null, severity: 'severe', source: 'clinic' }],
      noKnownAllergy: false,
      chronic: [{ name: 'صداع مزمن', sinceYear: 2020 }],
      medications: [{ name: 'أسبرين', anticoagulant: true }],
      lastVisit: { visitId: signed, state: 'signed' },
    });
    expect(visited(await visitOf(w, doctor.cookie, signed)).summary.lastVisit).toBeNull();
  });
});
