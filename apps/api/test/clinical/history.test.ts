// Spec A-07 criteria 14, 28, 49–51 (slice A-07-05; contract rows «التاريخ المرضي»): each type is
// added with the fields it has and no other; a change keeps what it replaced and names the version
// it saw; an item is ended with a reason, never deleted; one active allergy to an agent, by either
// of its names; «لا حساسية معروفة» stands only while no allergy is active; a doctor confirms what
// the patient said; «راجعتُه اليوم»; the common agents once their list is enabled; every write
// leaves an audit row that never says what the item says.
import { randomUUID } from 'node:crypto';
import { HISTORY_RULES } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { chartId } from '../appointments/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { enableList, hideList } from './diagnoses-support.ts';
import {
  addItemOf,
  agents,
  agentsOf,
  changeItemOf,
  confirmOf,
  endItemOf,
  history,
  historyOf,
  item,
  itemOn,
  itemRows,
  reviewed,
  reviewOf,
  revisionRows,
  revisions,
  revisionsOfItem,
  stated,
  stateNoneOf,
  todayOf,
} from './history-support.ts';
import { clinicalAudit } from './support.ts';

let w: DayWorld;
let doctor: Member;
let assistant: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_91);
  doctor = await w.doctor();
  assistant = await w.member('assistant');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

type Body = Record<string, unknown>;
const newChart = () => chartId(w.world, w.clinic);
const add = async (chart: string, body: Body, cookie = assistant.cookie) =>
  item(await addItemOf(w, cookie, chart, body));
const read = async (chart: string, cookie = doctor.cookie) =>
  history(await historyOf(w, cookie, chart));
const audit = (event: string) => clinicalAudit(w.clinic.clinicId, event);
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];
const reasons = (res: Parameters<typeof errorOf>[0]) =>
  errorOf(res).details?.map((d) => [d.path, d.reason]);

describe('an item of each type (criterion 14)', () => {
  it('is recorded with its fields, who and when, and read back', async () => {
    await enableList('diagnoses', '2026.1');
    const chart = await newChart();
    const soon = addDays(todayOf(w), 90);
    const all: Body[] = [
      { type: 'allergy', agent: ' البنسلين ', reaction: 'طفح', severity: 'severe' },
      { type: 'chronic', code: 'E11.9', listVersion: '2026.1', sinceYear: 2019 },
      { type: 'chronic', text: 'مرض نادر' },
      { type: 'medication', name: 'وارفارين', dose: '5 ملغ مساءً', anticoagulant: true },
      { type: 'surgery', name: 'استئصال الزائدة', year: 2011 },
      { type: 'family', text: 'سكري لدى الأب' },
      { type: 'social', text: 'مدخن', flagged: true },
      { type: 'pregnancy', expectedDate: soon },
    ];
    for (const body of all) await add(chart, body);
    const { items, noKnownAllergy, patientId, allowed } = await read(chart);
    expect([patientId, noKnownAllergy]).toEqual([chart, null]);
    expect(allowed).toEqual(['edit_history', 'mark_reviewed']);
    expect(items).toHaveLength(all.length);
    const of = (type: string) => items.filter((i) => i.type === type);
    expect(of('allergy')[0]).toMatchObject({
      agent: 'البنسلين',
      reaction: 'طفح',
      severity: 'severe',
      name: null,
      text: null,
      source: 'clinic',
      recordedAt: w.clock.now().toISOString(),
      confirmed: null,
      ended: null,
      alsoFrom: [],
      revisions: 0,
      allowed: ['edit_history', 'end_history'],
      version: 1,
    });
    expect(of('allergy')[0]?.recordedByName).not.toBeNull();
    const diseases = of('chronic').map((i) => i.disease?.list?.code ?? i.disease?.text);
    expect(diseases.sort()).toEqual(['E11.9', 'مرض نادر']);
    expect(of('medication')[0]).toMatchObject({ dose: '5 ملغ مساءً', anticoagulant: true });
    expect(of('surgery')[0]).toMatchObject({ name: 'استئصال الزائدة', year: 2011 });
    expect(of('social')[0]).toMatchObject({ text: 'مدخن', flagged: true, anticoagulant: null });
    expect(of('pregnancy')[0]).toMatchObject({ expectedDate: soon });
    const [first] = (await audit('clinical.history_added')).filter(
      (r) => (r.data as Body)['patientId'] === chart,
    );
    expect(first).toMatchObject({ actorId: assistant.userId });
    expect(first?.data).toEqual({ patientId: chart, version: 1, type: 'allergy' });
  });

  it('is refused with a field missing or not of its type, or a date that cannot be', async () => {
    const chart = await newChart();
    const yesterday = addDays(todayOf(w), -1);
    const nextYear = Number(todayOf(w).slice(0, 4)) + 1;
    const cases: [Body, [string, string][]][] = [
      [{ type: 'allergy' }, [['body.agent', 'history_field']]],
      [{ type: 'family', text: 'x', dose: 'y' }, [['body.dose', 'history_field']]],
      [{ type: 'chronic', sinceYear: 2000 }, [['body.code', 'history_field']]],
      [{ type: 'chronic', code: 'E11.9' }, [['body.code', 'history_field']]],
      [
        { type: 'chronic', code: 'E11.9', listVersion: '2026.1', text: 'x' },
        [['body.text', 'history_field']],
      ],
      [{ type: 'chronic', text: 'س'.repeat(201) }, [['body.text', 'history_field']]],
      [
        { type: 'chronic', code: 'A99.9', listVersion: '2026.1' },
        [['body.code', 'unknown_diagnosis']],
      ],
      [{ type: 'surgery', name: 'x', year: nextYear }, [['body.year', 'future_year']]],
      [{ type: 'chronic', text: 'x', sinceYear: nextYear }, [['body.sinceYear', 'future_year']]],
      [
        { type: 'pregnancy', expectedDate: yesterday },
        [['body.expectedDate', 'expected_date_past']],
      ],
    ];
    for (const [body, want] of cases) {
      const res = await addItemOf(w, doctor.cookie, chart, body);
      expect([res.statusCode, reasons(res)], JSON.stringify(body)).toEqual([400, want]);
    }
    for (const body of [{ type: 'no_known_allergy' }, { type: 'allergy', agent: '  ' }]) {
      expect((await addItemOf(w, doctor.cookie, chart, body)).statusCode).toBe(400);
    }
    expect(await itemRows(chart)).toEqual([]);
  });

  it('ends at the most a chart can hold', async () => {
    const chart = await newChart();
    const tenantId = w.clinic.clinicId;
    for (let i = 0; i < HISTORY_RULES.itemsMax; i += 1) {
      await itemOn({ tenantId, patientId: chart, type: 'social', fields: { text: String(i) } });
    }
    const res = await addItemOf(w, doctor.cookie, chart, { type: 'social', text: 'زيادة' });
    expect(reasons(res)).toEqual([['body.type', 'history_full']]);
  });
});

describe('a change', () => {
  it('keeps what it replaced, takes an optional field off and counts', async () => {
    const chart = await newChart();
    const first = await add(chart, { type: 'medication', name: 'ميتفورمين', dose: '500' });
    const change = { expectVersion: 1, dose: '850', flagged: true };
    const second = item(await changeItemOf(w, doctor.cookie, first.id, change));
    expect(second).toMatchObject({ dose: '850', flagged: true, revisions: 1, version: 2 });
    const third = item(
      await changeItemOf(w, doctor.cookie, first.id, { expectVersion: 2, dose: null }),
    );
    expect(third).toMatchObject({ name: 'ميتفورمين', dose: null, revisions: 2, version: 3 });
    const past = revisions(await revisionsOfItem(w, assistant.cookie, first.id));
    expect(past.map((r) => [r.dose, r.flagged])).toEqual([
      [null, true],
      ['850', true],
      ['500', false],
    ]);
    expect(past.every((r) => r.byName !== null)).toBe(true);
    const rows = (await audit('clinical.history_changed')).filter((r) => r.targetId === first.id);
    expect(rows.map((r) => r.data)).toEqual([
      { patientId: chart, version: 2, fields: ['dose', 'flagged'] },
      { patientId: chart, version: 3, fields: ['dose'] },
    ]);
    // Nothing changed: no revision; what was answered counts as a read of the history.
    const same = { expectVersion: 3, name: 'ميتفورمين', flagged: true };
    expect(item(await changeItemOf(w, doctor.cookie, first.id, same)).version).toBe(3);
    expect(await revisionRows(first.id)).toHaveLength(2);
    const [view] = (await audit('clinical.chart_viewed')).slice(-1);
    expect(view).toMatchObject({ actorId: doctor.userId, targetId: chart });
    expect(view?.data).toMatchObject({ part: 'history' });
  });

  it('names the version it saw, and keeps the item valid', async () => {
    const chart = await newChart();
    const disease = await add(chart, { type: 'chronic', text: 'ربو قديم' });
    const change = (body: Body) => changeItemOf(w, doctor.cookie, disease.id, body);
    const stale = await change({ expectVersion: 2, sinceYear: 2000 });
    expect(refusal(stale)).toEqual([409, 'stale']);
    expect(errorOf(stale).stale?.updatedByName).not.toBeNull();
    expect(reasons(await change({ expectVersion: 1, text: null }))).toEqual([
      ['body.code', 'history_field'],
    ]);
    expect(reasons(await change({ expectVersion: 1, dose: 'x' }))).toEqual([
      ['body.dose', 'history_field'],
    ]);
    // From typed to the list's, in one change.
    const listed = { expectVersion: 1, text: null, code: 'J45.9', listVersion: '2026.1' };
    expect(item(await change(listed)).disease?.list?.code).toBe('J45.9');
    expect((await changeItemOf(w, doctor.cookie, randomUUID(), listed)).statusCode).toBe(404);
  });

  it('of a pregnancy whose date has gone by asks its date only when it changes', async () => {
    const chart = await newChart();
    const id = await itemOn({
      tenantId: w.clinic.clinicId,
      patientId: chart,
      type: 'pregnancy',
      fields: { expectedDate: '2026-01-05' },
      source: 'clinic',
    });
    const flagged = { expectVersion: 1, flagged: true };
    expect(item(await changeItemOf(w, doctor.cookie, id, flagged)).version).toBe(2);
    const past = { expectVersion: 2, expectedDate: '2026-02-05' };
    expect(reasons(await changeItemOf(w, doctor.cookie, id, past))).toEqual([
      ['body.expectedDate', 'expected_date_past'],
    ]);
  });
});

describe('an ending («لم يعد قائماً»)', () => {
  it('needs a reason and a day not to come, and is final', async () => {
    const chart = await newChart();
    const { id } = await add(chart, { type: 'medication', name: 'أسبرين' });
    const end = (body: Body) => endItemOf(w, assistant.cookie, id, body);
    const today = todayOf(w);
    expect(reasons(await end({ expectVersion: 1, on: today, reason: ' ' }))).toEqual([
      ['body.reason', 'missing_reason'],
    ]);
    expect(
      reasons(await end({ expectVersion: 1, on: addDays(today, 1), reason: 'أوقفه' })),
    ).toEqual([['body.on', 'future_date']]);
    const done = item(await end({ expectVersion: 1, on: '2026-11-30', reason: 'أوقفه الطبيب' }));
    expect(done).toMatchObject({
      ended: { on: '2026-11-30', reason: 'أوقفه الطبيب' },
      allowed: [],
      revisions: 0,
      version: 2,
    });
    for (const res of [
      await end({ expectVersion: 2, on: today, reason: 'مرة أخرى' }),
      await changeItemOf(w, doctor.cookie, id, { expectVersion: 2, dose: '100' }),
    ]) {
      expect(refusal(res)).toEqual([409, 'stale']);
    }
    await add(chart, { type: 'social', text: 'يعمل ليلاً' });
    // Ended ones stay, after the active ones.
    expect((await read(chart)).items.map((i) => [i.type, i.ended === null])).toEqual([
      ['social', true],
      ['medication', false],
    ]);
    const [row] = (await audit('clinical.history_ended')).slice(-1);
    expect(row?.data).toEqual({ patientId: chart, version: 2 });
  });
});

describe('allergies (criterion 50)', () => {
  it('one active to an agent, by any spelling and either of its names', async () => {
    const chart = await newChart();
    const first = await add(chart, { type: 'allergy', agent: 'البنسلين' });
    for (const agent of ['البنسلين', ' البِنسلين', 'penicillin']) {
      const res = await addItemOf(w, doctor.cookie, chart, { type: 'allergy', agent });
      expect(refusal(res), agent).toEqual([409, 'duplicate_agent']);
    }
    const second = await add(chart, { type: 'allergy', agent: 'Aspirin' });
    const renamed = { expectVersion: 1, agent: 'Penicillin' };
    expect(refusal(await changeItemOf(w, doctor.cookie, second.id, renamed))).toEqual([
      409,
      'duplicate_agent',
    ]);
    // Its own agent, spelled otherwise, is no duplicate of itself.
    expect(item(await changeItemOf(w, doctor.cookie, first.id, renamed)).agent).toBe('Penicillin');
    await endItemOf(w, doctor.cookie, first.id, {
      expectVersion: 2,
      on: todayOf(w),
      reason: 'نُفيت باختبار',
    });
    await add(chart, { type: 'allergy', agent: 'البنسلين' });
  });

  it('two saves of one allergy at the same moment leave one', async () => {
    const chart = await newChart();
    const body = { type: 'allergy', agent: 'السمسم' };
    const answers = await Promise.all(
      [doctor, assistant].map((m) => addItemOf(w, m.cookie, chart, body)),
    );
    expect(answers.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(await itemRows(chart)).toHaveLength(1);
  });

  it('«لا حساسية معروفة» is stated once and ended by an allergy the same day', async () => {
    const chart = await newChart();
    const today = todayOf(w);
    const none = stated(await stateNoneOf(w, assistant.cookie, chart)).noKnownAllergy;
    expect(none.since).toBe(today);
    expect(none.byName).not.toBeNull();
    stated(await stateNoneOf(w, doctor.cookie, chart));
    expect(await itemRows(chart)).toHaveLength(1);
    const [view] = (await audit('clinical.chart_viewed')).slice(-1);
    expect(view).toMatchObject({ actorId: doctor.userId, targetId: chart });
    // The statement is no item: it is not in the list, and its id is no item's.
    const before = await read(chart);
    expect([before.noKnownAllergy, before.items]).toEqual([none, []]);
    const [row] = await itemRows(chart);
    const gone = { expectVersion: 1, on: today, reason: 'x' };
    expect((await endItemOf(w, doctor.cookie, row?.id ?? '', gone)).statusCode).toBe(404);

    const allergy = await add(chart, { type: 'allergy', agent: 'اللاتكس' });
    const after = await read(chart);
    expect([after.noKnownAllergy, after.items.map((i) => i.id)]).toEqual([null, [allergy.id]]);
    const rows = await itemRows(chart);
    expect(rows.find((r) => r.type === 'no_known_allergy')).toMatchObject({
      endedOn: today,
      endedReason: null,
      version: 2,
    });
    expect(refusal(await stateNoneOf(w, doctor.cookie, chart))).toEqual([
      409,
      'allergies_recorded',
    ]);
  });
});

describe('what the patient said (criterion 49)', () => {
  it('is the clinic’s once a doctor confirms it, once', async () => {
    const chart = await newChart();
    const id = await itemOn({
      tenantId: w.clinic.clinicId,
      patientId: chart,
      type: 'allergy',
      fields: { agent: 'البيض' },
    });
    const seen = (await read(chart)).items[0];
    expect(seen).toMatchObject({ source: 'self_reported', confirmed: null, recordedByName: null });
    expect(seen?.allowed).toEqual(['edit_history', 'end_history', 'confirm_self_reported']);
    expect((await read(chart, assistant.cookie)).items[0]?.allowed).toEqual([
      'edit_history',
      'end_history',
    ]);
    expect((await confirmOf(w, assistant.cookie, id)).statusCode).toBe(403);
    expect(refusal(await confirmOf(w, doctor.cookie, id, 9))).toEqual([409, 'stale']);
    const done = item(await confirmOf(w, doctor.cookie, id));
    expect(done).toMatchObject({ source: 'clinic', revisions: 0, version: 2 });
    expect(done.confirmed?.byName).not.toBeNull();
    expect(done.allowed).toEqual(['edit_history', 'end_history']);
    expect(refusal(await confirmOf(w, doctor.cookie, id, 2))).toEqual([409, 'not_self_reported']);
    const [row] = (await audit('clinical.history_confirmed')).slice(-1);
    expect(row).toMatchObject({ actorId: doctor.userId, targetId: id });
    // The confirmation is of what it said: a flag leaves it, other words end it.
    const change = async (body: Body) =>
      item(await changeItemOf(w, assistant.cookie, id, body)).confirmed;
    expect(await change({ expectVersion: 2, flagged: true })).toEqual(done.confirmed);
    expect(await change({ expectVersion: 3, severity: 'mild' })).toBeNull();
  });
});

describe('«راجعتُه اليوم» and the common agents (criterion 51)', () => {
  it('stamps the whole history with who and the day', async () => {
    const chart = await newChart();
    expect((await read(chart)).reviewed).toBeNull();
    const mark = reviewed(await reviewOf(w, assistant.cookie, chart)).reviewed;
    expect(mark.on).toBe(todayOf(w));
    expect((await read(chart)).reviewed).toEqual(mark);
    const [row] = (await audit('clinical.history_reviewed')).slice(-1);
    expect(row).toMatchObject({ actorId: assistant.userId, targetId: chart, data: {} });
  });

  it('offers the agents only while their list is enabled', async () => {
    const offered = async () => agents(await agentsOf(w, assistant.cookie));
    expect(await offered()).toEqual({ state: 'hidden', items: [] });
    await enableList('allergens', '2026.1');
    const { state, items } = await offered();
    expect(state).toBe('live');
    expect(items[0]).toEqual({ id: 'penicillin', nameAr: 'البنسلين', nameEn: 'Penicillin' });
    await hideList('allergens', '2026.1');
    expect(await offered()).toEqual({ state: 'hidden', items: [] });
    // Its names still tell a duplicate, and a typed agent is always taken.
    const chart = await newChart();
    await add(chart, { type: 'allergy', agent: 'صبغة حمراء' });
  });
});
