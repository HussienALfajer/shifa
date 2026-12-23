// Spec A-07 criteria 18, 34 (slice A-07-06): a section copied from the chart's last signed visit,
// never the chief complaint, marked with its doctor and date until the first edit, each reading of
// it audited; and a follow-up booked from one's own visit, through the booking's own rules, shown
// on the visit after signing too without moving its version.
import { randomUUID } from 'node:crypto';
import { visit, visitFollowUp } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { intervalOf } from '../../src/modules/clinical/follow-ups.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { chartId } from '../appointments/support.ts';
import { DAY, type DayWorld, dayWorld, type Member, NEXT_DAY } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import { bookOf, followUpBody, previous, previousOf } from './extras-support.ts';
import {
  clinicalAudit,
  noted,
  openOf,
  saveOf,
  section,
  signDirectly,
  textOf,
  visited,
  visitOf,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
const db = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await dayWorld(2026_12_92);
  doctor = await w.doctor();
  other = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const newChart = () => chartId(w.world, w.clinic);
const open = async (patientId: string, m = doctor) =>
  visited(
    await openOf(w, m.cookie, { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId }),
  );
const read = async (id: string, m = doctor) => visited(await visitOf(w, m.cookie, id));
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];
const reasons = (res: Parameters<typeof errorOf>[0]) =>
  errorOf(res).details?.map((d) => [d.path, d.reason]);

/** A signed visit of `m` on `day` with these sections. */
async function signedOn(
  patientId: string,
  day: string,
  texts: Record<string, string>,
  m = other,
  where: { branchId?: string } = {},
) {
  const { id } = await open(patientId, m);
  const sections = Object.entries(texts).map(([linkId, text]) => section(linkId, text));
  if (sections.length > 0) noted(await saveOf(w, m.cookie, id, sections));
  await db()
    .update(visit)
    .set({ createdAt: new Date(`${day}T09:00:00.000Z`), ...where })
    .where(eq(visit.id, id));
  await signDirectly(id, new Date(`${day}T10:00:00.000Z`));
  return id;
}

describe('«نفس الزيارة السابقة» (criterion 34)', () => {
  it('offers the last signed visit’s section, read and marked as a copy until an edit', async () => {
    const chart = await newChart();
    await signedOn(chart, '2026-08-01', { plan: 'خطة أقدم' });
    const last = await signedOn(chart, '2026-08-02', { plan: 'راحة وسوائل', chief_complaint: 'س' });
    const { id, allowed } = await open(chart);
    expect(allowed).toContain('copy_previous');
    const before = (await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).length;
    const copy = previous(await previousOf(w, doctor.cookie, id, 'plan'));
    const source = await read(last);
    const copiedFrom = {
      visitId: last,
      doctorName: source.doctor.name,
      signedAt: '2026-08-02T10:00:00.000Z',
    };
    expect(copy).toEqual({ text: 'راحة وسوائل', copiedFrom });
    const views = (await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).slice(before);
    expect(views.map((v) => v.data['visitId'])).toEqual([last, last]);
    expect(views[0]).toMatchObject({ actorId: doctor.userId, targetId: chart });

    const command = randomUUID();
    const sent = [section('plan', copy.text, 0, last)];
    const saved = noted(await saveOf(w, doctor.cookie, id, sent, command));
    expect(saved.sections).toEqual([{ linkId: 'plan', text: copy.text, version: 1, copiedFrom }]);
    expect(noted(await saveOf(w, doctor.cookie, id, sent, command))).toEqual(saved);
    const plan = async () => (await read(id)).sections.find((s) => s.linkId === 'plan');
    expect(await plan()).toMatchObject({ copiedFrom });
    // The same words again keep the mark; any edit clears it.
    noted(await saveOf(w, doctor.cookie, id, [section('plan', copy.text, 1)]));
    expect(await plan()).toMatchObject({ version: 1, copiedFrom });
    noted(await saveOf(w, doctor.cookie, id, [section('plan', `${copy.text} وراحة`, 1)]));
    expect(await plan()).toMatchObject({ version: 2, copiedFrom: null });
    // The first save's repeat answers its version, no longer the mark.
    const late = noted(await saveOf(w, doctor.cookie, id, sent, command));
    expect(late.sections).toMatchObject([{ version: 1, copiedFrom: null }]);
    // Marked again, then «تراجع عن النسخ» on the same words.
    noted(await saveOf(w, doctor.cookie, id, [section('plan', copy.text, 2, last)]));
    expect(await plan()).toMatchObject({ version: 3, copiedFrom });
    noted(await saveOf(w, doctor.cookie, id, [section('plan', copy.text, 3, null)]));
    expect(await plan()).toMatchObject({ version: 4, copiedFrom: null });
    expect(textOf(await read(last), 'plan')).toBe('راحة وسوائل');
  });

  it('has nothing to copy: no signed visit, an empty section, the chief complaint', async () => {
    const chart = await newChart();
    const first = await open(chart);
    expect(first.allowed).not.toContain('copy_previous');
    expect(refusal(await previousOf(w, doctor.cookie, first.id, 'plan'))).toEqual([
      404,
      'no_previous',
    ]);
    await signedOn(chart, '2026-08-03', { chief_complaint: 'ألم في الظهر' });
    const { id, allowed } = await open(chart);
    expect(allowed).not.toContain('copy_previous');
    const views = (await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).length;
    for (const linkId of ['chief_complaint', 'plan', 'none']) {
      expect(refusal(await previousOf(w, doctor.cookie, id, linkId)), linkId).toEqual([
        404,
        'no_previous',
      ]);
    }
    expect(await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).toHaveLength(views);
  });

  it('is for one’s own draft', async () => {
    const chart = await newChart();
    await signedOn(chart, '2026-08-04', { plan: 'راحة' });
    const { id } = await open(chart);
    expect(refusal(await previousOf(w, other.cookie, id, 'plan'))).toEqual([403, 'forbidden']);
    expect((await previousOf(w, doctor.cookie, randomUUID(), 'plan')).statusCode).toBe(404);
    await signDirectly(id);
    expect(refusal(await previousOf(w, doctor.cookie, id, 'plan'))).toEqual([409, 'visit_signed']);
  });

  it('refuses a mark that is not a copy: other words, section, chart, or an unsigned visit', async () => {
    const chart = await newChart();
    const source = await signedOn(chart, '2026-08-05', { plan: 'راحة', chief_complaint: 'سعال' });
    const elsewhere = await signedOn(await newChart(), '2026-08-05', { plan: 'راحة' });
    const draft = await open(chart, other);
    noted(await saveOf(w, other.cookie, draft.id, [section('plan', 'راحة')]));
    const { id } = await open(chart);
    for (const sent of [
      section('plan', 'راحة تامة', 0, source),
      section('assessment', 'راحة', 0, source),
      section('chief_complaint', 'سعال', 0, source),
      section('plan', 'راحة', 0, elsewhere),
      section('plan', 'راحة', 0, draft.id),
      section('plan', 'راحة', 0, randomUUID()),
      section('plan', 'راحة', 0, id),
    ]) {
      const res = await saveOf(w, doctor.cookie, id, [sent]);
      expect([res.statusCode, reasons(res)]).toEqual([
        400,
        [['body.sections.0.copiedFrom', 'not_copied']],
      ]);
    }
    expect((await read(id)).empty).toBe(true);
  });

  it('names no visit of a branch the reader does not read', async () => {
    const chart = await newChart();
    const branchId = await addBranch(w.clinic.clinicId, 'فرع بعيد');
    const source = await signedOn(chart, '2026-08-05', { plan: 'راحة' }, other, { branchId });
    const { id } = await open(chart);
    noted(await saveOf(w, doctor.cookie, id, [section('plan', 'راحة', 0, source)]));
    const markFor = async (cookie: string) =>
      visited(await visitOf(w, cookie, id)).sections.find((s) => s.linkId === 'plan')?.copiedFrom;
    expect(await markFor(doctor.cookie)).toMatchObject({ visitId: source });
    const here = [{ role: 'assistant' as const, branchId: w.clinic.branchId }];
    const reader = await activeMember(w.world, w.clinic, here);
    w.cookies.add(reader.cookie);
    expect(await markFor(reader.cookie)).toBeNull();
  });
});

describe('«موعد متابعة» (criterion 18)', () => {
  const follow = (
    patientId: string,
    visitId: string,
    date: string,
    time: string,
    cookie = doctor.cookie,
  ) =>
    bookOf(
      w,
      cookie,
      followUpBody(w, { doctorId: doctor.membershipId, patientId, visitId }, date, time),
    );

  it('books it like any appointment and shows the last one on the visit, signed too', async () => {
    const chart = await newChart();
    const before = await open(chart);
    expect(before).toMatchObject({ followUp: null, empty: true });
    expect(before.allowed).toContain('book_follow_up');
    const week = addDays(DAY, 7);
    const booked = await follow(chart, before.id, week, '09:00');
    expect(booked.statusCode, booked.body).toBe(201);
    const { id: appointmentId } = booked.json<{ id: string }>();
    const after = await read(before.id);
    expect(after).toMatchObject({
      version: before.version,
      empty: false,
      followUp: {
        interval: '1w',
        date: week,
        appointment: { id: appointmentId, state: 'booked' },
      },
    });
    const [row] = (await clinicalAudit(w.clinic.clinicId, 'clinical.follow_up_booked')).slice(-1);
    expect(row).toMatchObject({ actorId: doctor.userId, targetId: before.id });
    expect(row?.data).toEqual({ appointmentId });

    await signDirectly(before.id);
    const signed = await read(before.id);
    expect(signed.allowed).toEqual(['add_addendum', 'book_follow_up', 'attach']);
    expect((await follow(chart, before.id, NEXT_DAY, '09:00')).statusCode).toBe(201);
    expect((await read(before.id)).followUp).toMatchObject({ interval: 'other', date: NEXT_DAY });
  });

  it('answers a repeat with the same booking, recorded once', async () => {
    const chart = await newChart();
    const { id } = await open(chart);
    const body = followUpBody(
      w,
      { doctorId: doctor.membershipId, patientId: chart, visitId: id },
      addDays(DAY, 14),
      '09:10',
    );
    const book = async () => (await bookOf(w, doctor.cookie, body)).statusCode;
    expect([await book(), await book()]).toEqual([201, 201]);
    const rows = await db().select().from(visitFollowUp).where(eq(visitFollowUp.visitId, id));
    expect(rows).toHaveLength(1);
    expect((await read(id)).followUp?.interval).toBe('2w');
    const plain = await bookOf(w, doctor.cookie, { ...body, followUpOfVisitId: undefined });
    expect(refusal(plain)).toEqual([409, 'appointment_id_taken']);
  });

  it('refuses another chart, another’s visit, one not readable; and books nothing then', async () => {
    const chart = await newChart();
    const { id } = await open(chart);
    const wrong = await follow(await newChart(), id, NEXT_DAY, '10:00');
    expect([wrong.statusCode, reasons(wrong)]).toEqual([
      400,
      [['body.followUpOfVisitId', 'follow_up_patient']],
    ]);
    // Reception books, but reads no visit; a doctor books from their own only.
    expect((await follow(chart, id, NEXT_DAY, '10:00', w.desk.cookie)).statusCode).toBe(404);
    expect((await follow(chart, randomUUID(), NEXT_DAY, '10:00')).statusCode).toBe(404);
    const theirs = await bookOf(
      w,
      other.cookie,
      followUpBody(
        w,
        { doctorId: other.membershipId, patientId: chart, visitId: id },
        NEXT_DAY,
        '10:00',
      ),
    );
    expect(refusal(theirs)).toEqual([403, 'forbidden']);
    expect((await read(id)).followUp).toBeNull();
    // The time is still free: no refusal kept it.
    expect((await follow(chart, id, NEXT_DAY, '10:00')).statusCode).toBe(201);
    expect(refusal(await follow(chart, id, NEXT_DAY, '10:00'))).toEqual([409, 'slot_taken']);
    const rows = await db().select().from(visitFollowUp).where(eq(visitFollowUp.visitId, id));
    expect(rows).toHaveLength(1);
  });

  it('names the usual intervals, a short month’s last day too', () => {
    const cases = [
      ['2026-12-23', '2026-12-30', '1w'],
      ['2026-12-23', '2027-01-06', '2w'],
      ['2026-12-23', '2027-01-23', '1m'],
      ['2026-12-23', '2027-03-23', '3m'],
      ['2027-01-31', '2027-02-28', '1m'],
      ['2026-11-30', '2027-02-28', '3m'],
      ['2026-12-23', '2026-12-31', 'other'],
    ] as const;
    for (const [day, date, interval] of cases) expect(intervalOf(day, date)).toBe(interval);
  });
});
