// Spec A-07 criteria 11, 12, 28, 29, 37, 39, 40, 60 (slice A-07-04; contract rows «منتقي
// التشخيص»): the curated list reaches doctors only once enabled and stops while hidden, free text
// always works; a diagnosis is added once per visit by code or by name, with a side only where it
// has one; changes and removals name the version they saw and keep what they replaced; only the
// visit's own doctor, only while it is a draft; every write leaves an audit row of ids alone.
import { randomUUID } from 'node:crypto';
import { DIAGNOSES_2026_1, type DiagnosisList } from '@shifa/clinical-templates';
import { DIAGNOSIS_RULES } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { chartId } from '../appointments/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import {
  addOf,
  changeOf,
  diagnosed,
  diagnosisRevisions,
  diagnosisRows,
  enableList,
  hideList,
  listed,
  removeOf,
  searched,
  searchOf,
  started,
  startOf,
  typed,
} from './diagnoses-support.ts';
import { clinicalAudit, openOf, signDirectly, visited, visitOf } from './support.ts';

/** A later list: renames the stye, drops asthma, adds one. */
const NEXT: DiagnosisList = {
  ...DIAGNOSES_2026_1,
  version: '2027.1',
  items: DIAGNOSES_2026_1.items
    .filter((i) => i.code !== 'J45.9')
    .map((i) => (i.code === 'H00.0' ? { ...i, nameAr: 'الشعيرة الحادة' } : i)),
};
const DIABETES = 'E11.9';
const ASTHMA = 'J45.9';
/** A side is asked for it. */
const STYE = 'H00.0';

let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;
let patientId: string;

beforeAll(async () => {
  w = await dayWorld(2026_12_81, {
    clinicalContent: { ...PUBLISHED_CONTENT, diagnoses: [DIAGNOSES_2026_1, NEXT] },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  patientId = await chartId(w.world, w.clinic);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const newVisit = async (cookie = doctor.cookie) =>
  visited(
    await openOf(w, cookie, { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId }),
  ).id;
const read = async (id: string) => visited(await visitOf(w, doctor.cookie, id));
const audit = (event: string) => clinicalAudit(w.clinic.clinicId, event);
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];
const reasons = (res: Parameters<typeof errorOf>[0]) =>
  errorOf(res).details?.map((d) => [d.path, d.reason]);

describe('before any version is enabled (criterion 60)', () => {
  it('the search answers 409, a code is refused and free text works', async () => {
    const id = await newVisit();
    expect(refusal(await searchOf(w, doctor.cookie, { query: 'سكري' }))).toEqual([
      409,
      'list_hidden',
    ]);
    expect(started(await startOf(w, doctor.cookie, patientId)).list).toEqual({
      state: 'hidden',
      version: null,
      reviewedByName: null,
      reviewedOn: null,
    });
    const refused = await addOf(w, doctor.cookie, id, listed(DIABETES));
    expect(reasons(refused)).toEqual([['body.code', 'unknown_diagnosis']]);
    const added = diagnosed(await addOf(w, doctor.cookie, id, typed('ألم في الركبة')));
    expect(added).toMatchObject({ kind: 'free_text', list: null, text: 'ألم في الركبة' });
  });
});

describe('with a live version', () => {
  let visitId: string;
  beforeAll(async () => {
    await enableList('diagnoses', '2026.1');
    visitId = await newVisit();
  });

  it('the start says which one and who reviewed it, and is a read of the chart', async () => {
    const before = (await audit('clinical.chart_viewed')).length;
    const body = started(await startOf(w, doctor.cookie, patientId));
    expect(body.list).toEqual({
      state: 'live',
      version: '2026.1',
      reviewedByName: 'د. مراجع تجريبي',
      reviewedOn: '2026-12-01',
    });
    expect(body).toMatchObject({ problems: [], favourites: [] });
    const rows = await audit('clinical.chart_viewed');
    expect(rows).toHaveLength(before + 1);
    expect(rows.at(-1)).toMatchObject({ actorId: doctor.userId, targetId: patientId });
    expect(rows.at(-1)?.data).toMatchObject({ part: 'problems', roles: ['doctor'] });
    for (const cookie of [assistant.cookie, w.owner, w.desk.cookie]) {
      expect((await startOf(w, cookie, patientId)).statusCode).toBe(403);
    }
    expect((await startOf(w, doctor.cookie, randomUUID())).statusCode).toBe(404);
  });

  it('adds one to the draft, shown by the visit in the order added, and marks it in a search', async () => {
    const before = await read(visitId);
    expect(before).toMatchObject({ empty: true, diagnoses: [] });
    const stye = diagnosed(
      await addOf(w, doctor.cookie, visitId, listed(STYE, { laterality: 'left' })),
    );
    expect(stye).toMatchObject({
      kind: 'list',
      text: null,
      list: { code: STYE, codeSystem: 'ICD-10', codeVersion: '2019', listVersion: '2026.1' },
      laterality: 'left',
      certainty: 'confirmed',
      status: 'active',
      version: 1,
    });
    const text = diagnosed(
      await addOf(
        w,
        doctor.cookie,
        visitId,
        typed('ألم في الكتف', { laterality: 'both', certainty: 'provisional' }),
      ),
    );
    const after = await read(visitId);
    expect(after.diagnoses).toEqual([stye, text]);
    expect(after.empty).toBe(false);
    expect(after.version).toBe(before.version + 2);
    const [last] = (await audit('clinical.diagnosis_added')).slice(-1);
    expect(last).toMatchObject({ actorId: doctor.userId, targetId: visitId });
    expect(last?.data).toEqual({ patientId, diagnosisId: text.id, version: 1 });
    const items = searched(await searchOf(w, doctor.cookie, { query: 'الشعيرة', visitId })).items;
    expect(items[0]).toMatchObject({ code: STYE, inVisit: true, favourite: false });
    expect(searched(await searchOf(w, doctor.cookie, { query: 'الشعيرة' })).items[0]?.inVisit).toBe(
      false,
    );
  });

  it('refuses the same one twice, by code or by a name however spelled (gap 10)', async () => {
    for (const body of [
      listed(STYE, { laterality: 'right' }),
      typed('الشعيره (الجنجل)'),
      typed('stye'),
      typed('الم  فى الكتف'),
    ]) {
      expect(refusal(await addOf(w, doctor.cookie, visitId, body))).toEqual([
        409,
        'duplicate_diagnosis',
      ]);
    }
    const twice = await Promise.all(
      [1, 2].map(() => addOf(w, doctor.cookie, visitId, listed(DIABETES))),
    );
    expect(twice.map((r) => r.statusCode).sort()).toEqual([200, 409]);
  });

  it('takes a side only where the list has one (criterion 40), and only known codes', async () => {
    const id = await newVisit();
    const sided = await addOf(w, doctor.cookie, id, listed(DIABETES, { laterality: 'left' }));
    expect([sided.statusCode, reasons(sided)]).toEqual([400, [['body.laterality', 'not_lateral']]]);
    for (const body of [
      listed('A99.9'),
      listed(DIABETES, {}, '2027.1'),
      listed(DIABETES, {}, 'x'),
    ]) {
      expect(reasons(await addOf(w, doctor.cookie, id, body))).toEqual([
        ['body.code', 'unknown_diagnosis'],
      ]);
    }
    for (const body of [
      { kind: 'list', text: 'نص' },
      { ...typed('نص'), code: DIABETES },
      typed('   '),
      typed('ط'.repeat(201)),
    ]) {
      expect(refusal(await addOf(w, doctor.cookie, id, body))).toEqual([400, 'validation_failed']);
    }
    expect(await diagnosisRows(id)).toEqual([]);
  });

  it('answers a repeated command with what it added, also once removed', async () => {
    const id = await newVisit();
    const body = { ...listed(ASTHMA), commandId: randomUUID() };
    const first = diagnosed(await addOf(w, doctor.cookie, id, body));
    expect(diagnosed(await addOf(w, doctor.cookie, id, body))).toEqual(first);
    expect(await diagnosisRows(id)).toHaveLength(1);
    const otherBody = { ...body, certainty: 'provisional' };
    expect(refusal(await addOf(w, doctor.cookie, id, otherBody))).toEqual([
      409,
      'command_id_taken',
    ]);
    expect((await removeOf(w, doctor.cookie, id, first)).statusCode).toBe(204);
    expect(diagnosed(await addOf(w, doctor.cookie, id, body))).toEqual(first);
    expect(await diagnosisRows(id)).toEqual([]);
  });

  it('changes what is sent, on the version seen, and keeps what it replaced', async () => {
    const id = await newVisit();
    const one = diagnosed(await addOf(w, doctor.cookie, id, listed(STYE, { laterality: 'left' })));
    const change = (body: Record<string, unknown>) => changeOf(w, doctor.cookie, id, one.id, body);
    const second = diagnosed(
      await change({ expectVersion: 1, certainty: 'provisional', laterality: null }),
    );
    expect(second).toEqual({ ...one, certainty: 'provisional', laterality: null, version: 2 });
    const stale = await change({ expectVersion: 1, status: 'resolved' });
    expect(refusal(stale)).toEqual([409, 'stale']);
    expect(errorOf(stale).stale?.updatedByName).toBeTruthy();
    // Nothing new: nothing written.
    expect(diagnosed(await change({ expectVersion: 2, certainty: 'provisional' }))).toEqual(second);
    const third = diagnosed(await change({ expectVersion: 2, status: 'resolved' }));
    expect(third).toMatchObject({ status: 'resolved', version: 3 });
    expect((await audit('clinical.diagnosis_changed')).slice(-2).map((r) => r.data)).toEqual([
      { patientId, diagnosisId: one.id, version: 2, fields: ['laterality', 'certainty'] },
      { patientId, diagnosisId: one.id, version: 3, fields: ['status'] },
    ]);
    expect(refusal(await removeOf(w, doctor.cookie, id, second))).toEqual([409, 'stale']);
    expect((await removeOf(w, doctor.cookie, id, third)).statusCode).toBe(204);
    expect((await removeOf(w, doctor.cookie, id, third)).statusCode).toBe(404);
    expect(
      (await diagnosisRevisions(id)).map((r) => [r.version, r.laterality, r.status, r.removed]),
    ).toEqual([
      [1, 'left', 'active', false],
      [2, null, 'active', false],
      [3, null, 'resolved', true],
    ]);
    expect((await audit('clinical.diagnosis_removed')).at(-1)).toMatchObject({ targetId: id });
    expect(await read(id)).toMatchObject({ empty: true, diagnoses: [] });
    // It may be added again.
    diagnosed(await addOf(w, doctor.cookie, id, listed(STYE)));
  });

  it('ends at fifty in a visit', async () => {
    const id = await newVisit();
    for (let n = 1; n <= DIAGNOSIS_RULES.visitMax; n += 1) {
      diagnosed(await addOf(w, doctor.cookie, id, typed(`تشخيص تجريبي ${String(n)}`)));
    }
    const more = await addOf(w, doctor.cookie, id, typed('تشخيص زائد'));
    expect(refusal(more)).toEqual([409, 'diagnosis_limit']);
  });

  it('is the visit’s own doctor’s, and ends with its signing (criterion 29)', async () => {
    const id = await newVisit();
    const one = diagnosed(await addOf(w, doctor.cookie, id, listed(ASTHMA)));
    const everyWrite = async (cookie: string) => [
      refusal(await addOf(w, cookie, id, typed('صداع'))),
      refusal(await changeOf(w, cookie, id, one.id, { expectVersion: 1, status: 'resolved' })),
      refusal(await removeOf(w, cookie, id, one)),
    ];
    for (const m of [other, assistant]) {
      expect(await everyWrite(m.cookie)).toEqual(Array(3).fill([403, 'forbidden']));
    }
    // Nor does a search tell another doctor what the visit holds.
    const asked = await searchOf(w, other.cookie, { query: ASTHMA, visitId: id });
    expect(refusal(asked)).toEqual([403, 'forbidden']);
    // A diagnosis of another visit is unknown here.
    const elsewhere = await newVisit();
    expect((await removeOf(w, doctor.cookie, elsewhere, one)).statusCode).toBe(404);
    await signDirectly(id);
    expect(await everyWrite(doctor.cookie)).toEqual(Array(3).fill([409, 'visit_signed']));
    expect((await read(id)).diagnoses).toEqual([one]);
  });
});

describe('a later version, then the list hidden (criterion 60, gap 9)', () => {
  it('searches the new one, keeps old names on old diagnoses and still takes old codes', async () => {
    const id = await newVisit();
    const old = diagnosed(await addOf(w, doctor.cookie, id, listed(STYE)));
    await enableList('diagnoses', '2027.1');
    expect(
      searched(await searchOf(w, doctor.cookie, { query: STYE })).items.map((i) => i.nameAr),
    ).toEqual(['الشعيرة الحادة']);
    expect(searched(await searchOf(w, doctor.cookie, { query: ASTHMA })).items).toEqual([]);
    expect((await read(id)).diagnoses).toEqual([old]);
    // What a device kept offline: a code of the version it had.
    diagnosed(await addOf(w, doctor.cookie, id, listed(ASTHMA)));

    await hideList('diagnoses', '2027.1');
    expect(refusal(await searchOf(w, doctor.cookie, { query: STYE }))).toEqual([
      409,
      'list_hidden',
    ]);
    expect(started(await startOf(w, doctor.cookie, patientId)).list).toMatchObject({
      state: 'hidden',
      version: null,
    });
    diagnosed(await addOf(w, doctor.cookie, id, listed(DIABETES, {}, '2027.1')));
    expect((await read(id)).diagnoses.map((d) => d.list?.code)).toEqual([STYE, ASTHMA, DIABETES]);
  });
});
