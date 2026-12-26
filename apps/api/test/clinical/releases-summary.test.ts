// Spec A-11b criteria 22, 23, 53, 55, 70 (gap 20; slice A-11b-03; contract row `A11bRelease`): the
// summary of a signed visit is prepared for its doctor from three things alone, sent, corrected and
// taken back one version at a time; the note stays the clinic's; an addendum after it says so.
import { randomUUID } from 'node:crypto';
import { DIAGNOSES_2026_1 } from '@shifa/clinical-templates';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { cancelDirectly, memberWith } from '../appointments/support.ts';
import { archive, registered } from '../patients/support.ts';
import { DAY, type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { addOf, endedIn, typed } from './diagnoses-support.ts';
import { okBody } from './drugs-support.ts';
import { bookOf, followUpBody } from './extras-support.ts';
import { type Body, refused, visitFor } from './prescriptions-support.ts';
import {
  APP_SINCE,
  drafted,
  draftRaw,
  released,
  releaseOf,
  sendRaw,
  versionsOf,
  WORDS,
  withdrawRaw,
} from './releases-support.ts';
import { added, addendumOf, signedNow } from './signing-support.ts';
import { clinicalAudit, noted, saveOf, section, visited, visitOf } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;

beforeAll(async () => {
  w = await dayWorld(2027_04_12, {
    clinicalContent: { ...PUBLISHED_CONTENT, diagnoses: [DIAGNOSES_2026_1] },
    patientAppSince: APP_SINCE,
  });
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const tenantId = () => w.clinic.clinicId;
const code = (res: Parameters<typeof refused>[0]) => {
  const { status, code: name } = refused(res);
  return [status, name];
};
const send = (id: string, version: number, body: Body = {}, m = doctor) =>
  sendRaw(w, m.cookie, id, version, body);
const take = (id: string, version: number, body: Body = {}, m = doctor) =>
  withdrawRaw(w, m.cookie, id, version, body);
const signed = async () => {
  const { visitId, patientId } = await visitFor(w, doctor);
  await signedNow(w, doctor.cookie, visitId);
  return { visitId, patientId };
};
const read = async (id: string, m = doctor) => (await releaseOf(w, m.cookie, id)).summary;

describe('the draft (criterion 22)', () => {
  it('holds the diagnoses, the plan and the follow-up, and nothing else of the note', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const secret = 'ملاحظة خاصة بالطبيب';
    noted(
      await saveOf(w, doctor.cookie, visitId, [
        section('chief_complaint', `${secret} في الشكوى`),
        section('assessment', `${secret} في التقييم`),
        section('plan', 'راحة\r\nثلاثة\u0007أيام'),
      ]),
    );
    for (const text of ['التهاب بلعوم', 'فقر دم']) {
      okBody(await addOf(w, doctor.cookie, visitId, typed(text)));
    }
    const date = addDays(DAY, 7);
    const ids = { doctorId: doctor.membershipId, patientId, visitId };
    const booking = await bookOf(w, doctor.cookie, followUpBody(w, ids, date, '10:00'));
    expect(booking.statusCode, booking.body).toBe(201);
    await signedNow(w, doctor.cookie, visitId);

    const before = await clinicalAudit(tenantId());
    const res = await draftRaw(w, doctor.cookie, visitId);
    const [year = '', month = '', day = ''] = date.split('-');
    expect(drafted(res)).toEqual({
      found: 'التهاب بلعوم، فقر دم',
      // As it may be sent: a line end is one character, another control a space.
      todo: 'راحة\nثلاثة أيام',
      followUp: `بعد 7 أيام، يوم ${day}/${month}/${year}`,
    });
    expect(res.body).not.toContain(secret);
    // One reading of the visit; nothing kept, nothing shown.
    const audit = (await clinicalAudit(tenantId())).slice(before.length);
    expect(audit.map((r) => r.event)).toEqual(['clinical.visit_viewed']);
    expect([await read(visitId), await versionsOf(visitId)]).toEqual([null, []]);

    await cancelDirectly(tenantId(), booking.json<{ id: string }>().id);
    expect(drafted(await draftRaw(w, doctor.cookie, visitId)).followUp).toBe('');
    // With no booking standing, the one the doctor meant (A-09-03).
    const meant = { commandId: randomUUID(), interval: 'other', date: addDays(DAY, 2) };
    const url = `/clinical/visits/${visitId}/follow-up`;
    okBody(await put(w.world.app, url, meant, doctor.cookie));
    const [y = '', m = '', d = ''] = meant.date.split('-');
    expect(drafted(await draftRaw(w, doctor.cookie, visitId)).followUp).toBe(
      `بعد يومين، يوم ${d}/${m}/${y}`,
    );
  });

  it('leaves out a diagnosis that ended in the visit (audit C-3; OD-320)', async () => {
    const { visitId } = await visitFor(w, doctor);
    okBody(await addOf(w, doctor.cookie, visitId, typed('التهاب بلعوم')));
    await endedIn(w, doctor.cookie, visitId, 'فقر دم');
    await signedNow(w, doctor.cookie, visitId);
    expect(drafted(await draftRaw(w, doctor.cookie, visitId)).found).toBe('التهاب بلعوم');
  });

  it('is empty where the visit says nothing, and only of one’s own signed visit', async () => {
    const { visitId } = await signed();
    expect(drafted(await draftRaw(w, doctor.cookie, visitId))).toEqual({
      found: '',
      todo: '',
      followUp: '',
    });
    for (const cookie of [other.cookie, assistant.cookie, w.desk.cookie, w.owner]) {
      expect(code(await draftRaw(w, cookie, visitId))).toEqual([403, 'forbidden']);
    }
    const open = await visitFor(w, doctor);
    expect(code(await draftRaw(w, doctor.cookie, open.visitId))).toEqual([409, 'not_signed']);
    expect(code(await draftRaw(w, doctor.cookie, randomUUID()))).toEqual([404, 'not_found']);
  });
});

describe('sending, correcting and taking back (criteria 22, 53, 70)', () => {
  it('keeps every version whole; the last is what the patient sees', async () => {
    const { visitId } = await signed();
    const sent = released(await send(visitId, 0));
    expect(sent).toMatchObject({
      state: 'waiting_account',
      how: 'by_doctor',
      version: 1,
      openedAt: null,
      allowed: ['edit', 'hide'],
    });
    expect(await read(visitId)).toEqual({ ...WORDS, release: sent });
    const corrected = { ...WORDS, todo: 'راحة وسوائل دافئة' };
    // The same words are no new version; others are, with the parts left empty.
    expect(released(await send(visitId, 1)).version).toBe(1);
    expect(released(await send(visitId, 1, { ...corrected, followUp: '' })).version).toBe(2);
    expect(await read(visitId)).toMatchObject({ ...corrected, followUp: '' });

    const gone = released(await take(visitId, 2));
    expect(gone).toMatchObject({ state: 'withdrawn', version: 3, allowed: ['show'] });
    expect(released(await take(visitId, 3)).version).toBe(3);
    expect(released(await send(visitId, 3, corrected))).toMatchObject({
      state: 'waiting_account',
      version: 4,
    });
    expect((await versionsOf(visitId)).map((v) => [v.state, v.todo, v.followUp])).toEqual([
      ['shown', WORDS.todo, WORDS.followUp],
      ['shown', corrected.todo, ''],
      ['withdrawn', corrected.todo, ''],
      ['shown', corrected.todo, WORDS.followUp],
    ]);
    // The log says who did what, never what the summary said.
    const rows = await clinicalAudit(tenantId(), 'clinical.release_changed');
    expect(rows.length).toBeGreaterThan(3);
    for (const word of Object.values(corrected)) {
      expect(JSON.stringify(rows)).not.toContain(word);
    }
  });

  it('refuses what is empty, too long or unprintable, in 400s that repeat nothing', async () => {
    const { visitId } = await signed();
    const empty = { found: ' ', todo: '', followUp: '\n' };
    expect(refused(await send(visitId, 0, empty))).toMatchObject({
      status: 400,
      reason: 'missing_required',
    });
    const long = { found: 'أ'.repeat(600), todo: 'ب'.repeat(400), followUp: 'ج' };
    const res = await send(visitId, 0, long);
    expect(refused(res)).toMatchObject({ status: 400, reason: 'too_long' });
    expect(res.body).not.toContain('أأأ');
    expect((await send(visitId, 0, { found: 'قبل\u0000بعد' })).statusCode).toBe(400);
    expect(released(await send(visitId, 0, { ...long, followUp: '' })).version).toBe(1);
  });

  it('is of a signed visit of one’s own', async () => {
    const open = await visitFor(w, doctor);
    expect(code(await send(open.visitId, 0))).toEqual([409, 'not_signed']);
    expect(code(await take(open.visitId, 1))).toEqual([409, 'not_signed']);
    const { visitId } = await signed();
    expect(code(await take(visitId, 1))).toEqual([409, 'stale']);
    released(await send(visitId, 0));
    const off = [{ key: 'clinical.release', granted: false }];
    const plain = (await memberWith(w.world, w.clinic, 'doctor', off)) as Member;
    for (const m of [other, assistant, w.desk, plain]) {
      expect(code(await send(visitId, 1, {}, m))).toEqual([403, 'forbidden']);
      expect(code(await take(visitId, 1, {}, m))).toEqual([403, 'forbidden']);
    }
    // Who reads the visit reads what was sent, and changes nothing.
    for (const m of [other, assistant]) {
      expect(await read(visitId, m)).toMatchObject({ ...WORDS, release: { allowed: [] } });
    }
    expect(await versionsOf(visitId)).toHaveLength(1);
  });

  it('lets one of two editors through, and answers a command again', async () => {
    const { visitId } = await signed();
    const commandId = randomUUID();
    const first = released(await send(visitId, 0, { commandId }));
    expect(released(await send(visitId, 0, { commandId }))).toEqual(first);
    for (const res of [
      await send(visitId, 0, { commandId, todo: 'غير ذلك' }),
      await take(visitId, 1, { commandId }),
    ]) {
      expect(code(res)).toEqual([409, 'command_id_taken']);
    }
    const answers = await Promise.all(['أول', 'ثانٍ'].map((todo) => send(visitId, 1, { todo })));
    expect(answers.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const late = answers.find((r) => r.statusCode === 409);
    if (!late) throw new Error('both went through');
    expect(refused(late)).toMatchObject({
      code: 'stale',
      stale: { updatedAt: w.clock.now().toISOString() },
    });
    expect(await versionsOf(visitId)).toHaveLength(2);
  });
});

describe('beside the note', () => {
  it('leaves the signed visit as it is', async () => {
    const { visitId } = await signed();
    const before = visited(await visitOf(w, doctor.cookie, visitId));
    released(await send(visitId, 0));
    expect(visited(await visitOf(w, doctor.cookie, visitId))).toEqual(before);
  });

  it('reminds of an addendum after the summary, until it is sent again (gap 20)', async () => {
    const { visitId } = await signed();
    const after = async () => (await releaseOf(w, doctor.cookie, visitId)).addendumAfter;
    added(await addendumOf(w, doctor.cookie, visitId));
    expect(await after()).toBeNull();
    w.clock.advanceBy(1000);
    released(await send(visitId, 0));
    expect(await after()).toBeNull();
    w.clock.advanceBy(1000);
    added(await addendumOf(w, other.cookie, visitId));
    expect(await after()).toBe(w.clock.now().toISOString());
    w.clock.advanceBy(1000);
    released(await send(visitId, 1, { todo: 'راحة، ومراجعة التحليل' }));
    expect(await after()).toBeNull();
  });

  it('forgets the addendum when its doctor sends the same words again, with no new version', async () => {
    const { visitId, patientId } = await signed();
    const after = async () => (await releaseOf(w, doctor.cookie, visitId)).addendumAfter;
    const checks = async () =>
      (await clinicalAudit(tenantId(), 'clinical.release_changed'))
        .map((r) => r.data as { subjectId?: string; because?: string })
        .filter((d) => d.subjectId === visitId && d.because === 'checked');
    const sent = released(await send(visitId, 0));
    w.clock.advanceBy(1000);
    added(await addendumOf(w, doctor.cookie, visitId));
    expect(await after()).not.toBeNull();
    w.clock.advanceBy(1000);
    expect(released(await send(visitId, 1))).toEqual(sent);
    expect(await after()).toBeNull();
    expect(await checks()).toEqual([
      { patientId, subject: 'summary', subjectId: visitId, version: 1, because: 'checked' },
    ]);
    // Nothing to read again: nothing is written.
    released(await send(visitId, 1));
    expect([(await checks()).length, (await versionsOf(visitId)).length]).toEqual([1, 1]);
    // Another addendum asks again, and a new version starts afresh.
    w.clock.advanceBy(1000);
    added(await addendumOf(w, doctor.cookie, visitId));
    expect(await after()).toBe(w.clock.now().toISOString());
    released(await send(visitId, 1, { todo: 'غير ذلك' }));
    w.clock.advanceBy(1000);
    added(await addendumOf(w, doctor.cookie, visitId));
    expect(await after()).toBe(w.clock.now().toISOString());
  });

  it('of an archived chart is taken back alone', async () => {
    const chart = await registered(w.world, w.owner);
    const { visitId } = await visitFor(w, doctor, chart.id);
    await signedNow(w, doctor.cookie, visitId);
    released(await send(visitId, 0));
    const { statusCode } = await archive(w.world, w.owner, chart.id, chart.updatedAt);
    expect(statusCode).toBe(200);
    expect((await read(visitId))?.release.allowed).toEqual(['hide']);
    const refusal = [409, 'patient_archived'];
    expect(code(await draftRaw(w, doctor.cookie, visitId))).toEqual(refusal);
    expect(code(await send(visitId, 1, { todo: 'غير ذلك' }))).toEqual(refusal);
    expect(released(await take(visitId, 1))).toMatchObject({ state: 'withdrawn', allowed: [] });
    expect(code(await send(visitId, 2))).toEqual(refusal);
  });
});
