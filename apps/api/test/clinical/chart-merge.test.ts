// Spec A-07 criterion 46, gap 17 (slice A-07-05; A-03 criterion 8): a chart merge moves the clinical
// record; a visit names the file it was written on, also after a second merge; what both charts say
// alike is combined once with its second source, what differs stays; an allergy on either ends the
// other's «لا حساسية معروفة»; the preview counts what joins, without reading it.
import { chartProblem, historyItem } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { merged, previewed } from '../patients/merge-support.ts';
import { registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { problemOn } from './diagnoses-support.ts';
import {
  addItemOf,
  changeItemOf,
  history,
  historyOf,
  item,
  itemOn,
  itemRows,
  reviewOf,
  revisions,
  revisionsOfItem,
  stateNoneOf,
  summary,
  summaryOf,
  timeline,
  timelineOf,
  todayOf,
} from './history-support.ts';
import { clinicalAudit, openOf, visited } from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_94);
  doctor = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const db = () => superuserDb(workerDatabaseName());
const tenantId = () => w.clinic.clinicId;
const newChart = async () => {
  const { id, fileNumber } = await registered(w.world, w.owner);
  return { id, fileNumber };
};
const add = async (chart: string, body: Record<string, unknown>) =>
  item(await addItemOf(w, doctor.cookie, chart, body));
const read = async (chart: string) => history(await historyOf(w, doctor.cookie, chart));
const visitFor = async (patientId: string) =>
  visited(
    await openOf(w, doctor.cookie, {
      patientId,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  ).id;
const merge = (keep: string, left: string) => merged(w.world, w.owner, keep, left);
const moves = async (event: string, targetId: string) =>
  (await clinicalAudit(tenantId(), event))
    .filter((r) => r.targetId === targetId)
    .map((r) => r.data);

describe('visits', () => {
  it('name the file they were written on, over a chain of merges', async () => {
    const [first, second, last] = [await newChart(), await newChart(), await newChart()];
    const id = await visitFor(first.id);
    const own = await visitFor(last.id);
    await merge(second.id, first.id);
    await merge(last.id, second.id);
    const { items } = timeline(await timelineOf(w, doctor.cookie, last.id));
    expect(new Map(items.map((i) => [i.visit?.visitId, i.visit?.fromFileNumber]))).toEqual(
      new Map([
        [id, first.fileNumber],
        [own, null],
      ]),
    );
  });
});

describe('the history', () => {
  it('counts in the preview what joins, and joins it', async () => {
    const [keep, left] = [await newChart(), await newChart()];
    const visit = await visitFor(left.id);
    await problemOn({ tenantId: tenantId(), patientId: left.id, fromVisitId: visit });
    await add(left.id, { type: 'family', text: 'ضغط' });
    const kept = await add(keep.id, { type: 'social', text: 'مدخن' });
    await stateNoneOf(w, doctor.cookie, left.id);
    await reviewOf(w, doctor.cookie, left.id);
    const { clinicalCounts } = await previewed(w.world, w.owner, keep.id, left.id, keep.id);
    expect(clinicalCounts).toEqual({
      visits: 1,
      problems: 1,
      history: 1,
      attachments: 0,
      documents: 0,
    });
    await merge(keep.id, left.id);
    const body = await read(keep.id);
    expect(body.items.map((i) => [i.type, i.version]).sort()).toEqual([
      ['family', 2],
      ['social', kept.version],
    ]);
    // Neither chart had an allergy: the statement comes along. The review was of the other's.
    expect(body.noKnownAllergy).not.toBeNull();
    expect(body.reviewed).toBeNull();
    const family = body.items.find((i) => i.type === 'family');
    expect(await moves('clinical.history_moved', family?.id ?? '')).toEqual([
      { patientId: keep.id, fromPatientId: left.id },
    ]);
    // A screen opened before the merge is told.
    const stale = { expectVersion: 1, flagged: true };
    const res = await changeItemOf(w, doctor.cookie, family?.id ?? '', stale);
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'stale']);
  });

  it('combines an item both say, whatever its spelling, and keeps what differs', async () => {
    const [keep, left] = [await newChart(), await newChart()];
    const mine = await add(keep.id, { type: 'allergy', agent: 'البيض', severity: 'mild' });
    const theirs = await add(left.id, {
      type: 'allergy',
      agent: ' البِيض',
      severity: 'mild',
      flagged: true,
    });
    await add(keep.id, { type: 'medication', name: 'أسبرين', dose: '100' });
    await add(left.id, { type: 'medication', name: 'أسبرين', dose: '300' });
    await merge(keep.id, left.id);
    const { items } = await read(keep.id);
    const allergies = items.filter((i) => i.type === 'allergy');
    expect(allergies).toHaveLength(1);
    expect(allergies[0]).toMatchObject({
      id: mine.id,
      flagged: true,
      revisions: 1,
      alsoFrom: [{ source: 'clinic', fileNumber: left.fileNumber }],
    });
    const past = revisions(await revisionsOfItem(w, doctor.cookie, mine.id));
    expect(past.map((r) => r.flagged)).toEqual([true, false]);
    expect(items.filter((i) => i.type === 'medication').map((i) => i.dose)).toEqual(
      expect.arrayContaining(['100', '300']),
    );
    expect(await moves('clinical.history_moved', theirs.id)).toEqual([
      { patientId: keep.id, fromPatientId: left.id, combinedIntoId: mine.id },
    ]);
    // The kept item was changed too: it took the «تنبيه».
    expect(await moves('clinical.history_changed', mine.id)).toEqual([
      { patientId: keep.id, version: 2, fields: ['flagged'] },
    ]);
  });

  it('leaves two alike of one chart two: they may be two operations', async () => {
    const [keep, left] = [await newChart(), await newChart()];
    for (const id of [keep.id, keep.id, left.id]) {
      await add(id, { type: 'surgery', name: 'قيصرية' });
    }
    await merge(keep.id, left.id);
    const { items } = await read(keep.id);
    expect(items.map((i) => i.alsoFrom.length).sort()).toEqual([0, 1]);
  });

  it('knows an agent by either name, a code in any list version, no thinner said as none', async () => {
    const [keep, left] = [await newChart(), await newChart()];
    const base = { tenantId: tenantId(), source: 'clinic' as const };
    const both = async (type: 'allergy' | 'chronic' | 'medication', a: object, b: object) => {
      await itemOn({ ...base, patientId: keep.id, type, fields: a });
      await itemOn({ ...base, patientId: left.id, type, fields: b });
    };
    await both('allergy', { agent: 'البنسلين' }, { agent: 'penicillin' });
    await both(
      'chronic',
      { code: 'I10', listVersion: '2026.1' },
      { code: 'I10', listVersion: '9' },
    );
    await both('medication', { name: 'بنادول' }, { name: 'بنادول', anticoagulant: false });
    await both('medication', { name: 'أسبرين' }, { name: 'أسبرين', anticoagulant: true });
    await merge(keep.id, left.id);
    const { items } = await read(keep.id);
    expect(items.map((i) => i.type).sort()).toEqual([
      'allergy',
      'chronic',
      'medication',
      'medication',
      'medication',
    ]);
  });

  it('no longer counts a review made before items joined', async () => {
    const [keep, empty, left] = [await newChart(), await newChart(), await newChart()];
    await reviewOf(w, doctor.cookie, keep.id);
    await merge(keep.id, empty.id);
    expect((await read(keep.id)).reviewed).not.toBeNull();
    await itemOn({
      tenantId: tenantId(),
      patientId: left.id,
      type: 'allergy',
      fields: { agent: 'السمك', severity: 'severe' },
    });
    w.clock.advanceBy(60_000);
    await merge(keep.id, left.id);
    expect((await read(keep.id)).reviewed).toBeNull();
    expect(summary(await summaryOf(w, doctor.cookie, keep.id)).reviewedHistory).toBeNull();
    w.clock.advanceBy(60_000);
    await reviewOf(w, doctor.cookie, keep.id);
    expect((await read(keep.id)).reviewed).not.toBeNull();
  });

  it('keeps the clinic’s word over the patient’s own, and every source over two merges', async () => {
    const [keep, left, third] = [await newChart(), await newChart(), await newChart()];
    const said = { type: 'chronic' as const, fields: { text: 'ربو' }, tenantId: tenantId() };
    const own = await itemOn({ ...said, patientId: keep.id });
    const clinic = await add(left.id, { type: 'chronic', text: 'ربو' });
    await merge(keep.id, left.id);
    expect((await read(keep.id)).items).toMatchObject([
      {
        id: clinic.id,
        source: 'clinic',
        alsoFrom: [{ source: 'self_reported', fileNumber: null }],
      },
    ]);
    const last = await add(third.id, { type: 'chronic', text: 'ربو' });
    await merge(third.id, keep.id);
    const [one, ...rest] = (await read(third.id)).items;
    expect(rest).toEqual([]);
    expect([one?.id, one?.alsoFrom.map((s) => s.fileNumber)]).toEqual([
      last.id,
      [keep.fileNumber, left.fileNumber],
    ]);
    const [row] = await db().select().from(historyItem).where(eq(historyItem.id, own));
    expect(row).toMatchObject({ patientId: third.id, combinedIntoId: last.id });
    // Combined on the kept chart first (it left none), then carried along by the second merge.
    expect(await moves('clinical.history_moved', own)).toEqual([
      { patientId: keep.id, combinedIntoId: clinic.id },
      { patientId: third.id, fromPatientId: keep.id, combinedIntoId: last.id },
    ]);
  });

  it('ends «لا حساسية معروفة» when either chart has an allergy, and keeps one otherwise', async () => {
    const [keep, left] = [await newChart(), await newChart()];
    await stateNoneOf(w, doctor.cookie, keep.id);
    await add(left.id, { type: 'allergy', agent: 'السمك' });
    await merge(keep.id, left.id);
    const body = await read(keep.id);
    expect([body.noKnownAllergy, body.items.length]).toEqual([null, 1]);
    const ended = (await itemRows(keep.id)).find((r) => r.type === 'no_known_allergy');
    expect(ended?.endedOn).toBe(todayOf(w));
    expect(await moves('clinical.history_ended', ended?.id ?? '')).toEqual([
      { patientId: keep.id, version: 2 },
    ]);

    const [a, b] = [await newChart(), await newChart()];
    await stateNoneOf(w, doctor.cookie, a.id);
    await stateNoneOf(w, doctor.cookie, b.id);
    await merge(a.id, b.id);
    expect((await read(a.id)).noKnownAllergy).not.toBeNull();
  });
});

describe('the problem list', () => {
  it('combines two active ones of a diagnosis and side: the confirmed one stays', async () => {
    const [keep, left] = [await newChart(), await newChart()];
    const on = async (chart: string, extra: Partial<typeof chartProblem.$inferInsert> = {}) =>
      problemOn({
        tenantId: tenantId(),
        patientId: chart,
        fromVisitId: await visitFor(chart),
        ...extra,
      });
    const guess = await on(keep.id, { certainty: 'provisional', since: '2026-01-01' });
    const sure = await on(left.id, { since: '2026-05-01' });
    const right = await on(left.id, { code: 'M17.9', laterality: 'right' });
    const other = await on(keep.id, { code: 'M17.9', laterality: 'left' });
    await merge(keep.id, left.id);
    const { problems } = summary(await summaryOf(w, doctor.cookie, keep.id));
    expect(problems.map((p) => p.id).sort()).toEqual([sure, right, other].sort());
    const [row] = await db().select().from(chartProblem).where(eq(chartProblem.id, guess));
    expect(row).toMatchObject({ combinedIntoId: sure, version: 2 });
    expect(await moves('clinical.problem_moved', guess)).toEqual([
      { patientId: keep.id, combinedIntoId: sure },
    ]);
  });
});
