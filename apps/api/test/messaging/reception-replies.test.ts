// Spec A-09 criteria 17, 18, 40, 41, 55 (slice A-09-04; contract rows of «ردود تحتاجك»): «تأكيد»
// confirms the one appointment it is of, as the patient; «إلغاء» only asks; an unsure or late answer
// changes nothing and goes to a person; one of two members decides; whatever changes the
// appointment closes its reply; what the patient wrote is kept nowhere.
import { randomUUID } from 'node:crypto';
import { type AppointmentDetail, CancelledAppointment, Reply } from '@shifa/contracts';
import { auditEvent, patient } from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EVERY_DAY, typeId } from '../appointments/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { setWeek, slot } from '../scheduling/schedule-support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  call,
  change,
  type EngineWorld,
  engineWorld,
  lastKey,
  messagesOf,
  person,
  slotFor,
  su,
  until,
} from './engine-support.ts';
import {
  historyRows,
  noticeRows,
  noticesOf,
  ok,
  type Reminded,
  refused,
  reminded,
  repliesOf,
  replyFor,
  replyList,
  rowOf,
  says,
  unreadOf,
} from './reception-support.ts';

let w: EngineWorld;
let second: { cookie: string; membershipId: string };
let elsewhere: { cookie: string };
let other: { membershipId: string };
let tab: string;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_42);
  second = await activeMember(w, w.linked, [{ role: 'receptionist', branchId: null }]);
  const branchId = await addBranch(w.linked.clinicId);
  elsewhere = await activeMember(w, w.linked, [{ role: 'receptionist', branchId }]);
  other = await activeMember(w, w.linked, [{ role: 'doctor', branchId: null }]);
  await setWeek(w.app, w.linked.owner.cookie, other.membershipId, {
    branchId: w.linked.branchId,
    stepMinutes: 10,
    shifts: EVERY_DAY.map((d) => slot(d, '08:00', '16:00')),
  });
  ({ tab } = await supportTabOn(w, w.linked));
}, 180_000);
afterAll(async () => {
  await w.close();
});

const statusOf = async (p: Reminded) => (await rowOf(p.card.id)).status;

const detail = async (p: Reminded): Promise<AppointmentDetail> =>
  ok(await call(w.app, 'GET', `/appointments/${p.card.id}`, w.desk.cookie));

const answerTo = (
  p: Reminded,
  verb: 'cancel' | 'confirm',
  expectedUpdatedAt: string,
  replyId: string,
  cookie = w.desk.cookie,
) =>
  call(w.app, 'POST', `/appointments/${p.card.id}/${verb}`, cookie, {
    ...(verb === 'cancel' ? { reason: 'patient_request' } : { channel: 'phone' }),
    expectedUpdatedAt,
    replyId,
  });

/** At the same time, with another doctor or of another type. */
const reschedule = (p: Reminded, to: { doctorId?: string; typeId?: string }) =>
  call(w.app, 'POST', `/appointments/${p.card.id}/reschedule`, w.linked.owner.cookie, {
    start: p.card.start,
    queue: null,
    doctorId: w.doctor.membershipId,
    typeId: w.type,
    roomId: null,
    overbook: false,
    expectedUpdatedAt: p.card.updatedAt,
    ...to,
  });

const close = (
  id: string,
  verb: 'keep' | 'seen',
  cookie = w.desk.cookie,
  commandId: string = randomUUID(),
) => call(w.app, 'POST', `/messaging/replies/${id}/${verb}`, cookie, { commandId });

const some = (people: Reminded[], n: number): Reminded => {
  const p = people[n];
  if (!p) throw new Error('nobody');
  return p;
};

/** Two charts of one phone. */
async function family() {
  const parent = await person(w);
  const child = await person(w, false);
  await su()
    .update(patient)
    .set({ contactPhone: parent.phone, relation: 'son' })
    .where(eq(patient.id, child.id));
  return [parent, { id: child.id, phone: parent.phone }];
}

describe('who sees it', () => {
  it('is whoever sends messages in that branch; a support session reads no name', async () => {
    // Never reminded, so without waiting a day: a support session lives an hour.
    const p = await person(w);
    const card = await slotFor(w, p.id, 7, '09:00');
    await says(w, p.phone, 'إلغاء');
    const { id } = await replyFor(w, card.id);
    expect((await close(id, 'seen', w.doctor.cookie)).statusCode).toBe(403);
    expect(refused(await close(id, 'seen', elsewhere.cookie))).toMatchObject({
      status: 403,
      code: 'branch_not_held',
    });
    const list = await replyList(w, tab);
    expect(list.items.map((r) => [r.patient.name, r.appointment.doctorName])).toEqual([
      [null, null],
    ]);
    // Its bell is nobody's, and names no patient.
    expect(await unreadOf(w, tab)).toBe(0);
    const [bell] = (await noticesOf(w, tab)).items;
    expect(bell).toMatchObject({ kind: 'unclear_reply', handledBy: null });
    expect([bell?.subject?.patientName, bell?.subject?.doctorName]).toEqual([null, null]);
    expect(refused(await close(id, 'seen', tab))).toMatchObject({
      status: 403,
      code: 'support_read_only',
    });
    ok(await close(id, 'seen'));
  });
});

describe('what a word does', () => {
  it('«تأكيد» confirms by itself, as the patient, and says so', async () => {
    const [p] = await reminded(w, 1, '11:00');
    if (!p) throw new Error('nobody');
    await says(w, p.phone, ' «تأكيد». ');
    expect(await statusOf(p)).toBe('confirmed');
    const card = await detail(p);
    expect(card).toMatchObject({ reply: null, confirmedVia: 'patient' });
    expect(card.history.find((h) => h.action === 'confirmed')).toMatchObject({
      actorKind: 'patient',
      actorName: null,
    });
    const [audit] = await su()
      .select()
      .from(auditEvent)
      .where(
        and(eq(auditEvent.targetId, p.card.id), eq(auditEvent.event, 'appointment.confirmed')),
      );
    expect(audit).toMatchObject({ actorId: null, data: { channel: 'whatsapp', actor: 'patient' } });
    expect(await repliesOf(p.card.id)).toEqual([]);
    // Said again, nothing is written again.
    await says(w, p.phone, 'تأكيد');
    expect((await historyRows(p.card.id)).filter((h) => h.kind === 'confirmed')).toHaveLength(1);
  });

  it('«إلغاء» asks and cancels nothing; the patient may still change their mind', async () => {
    const people = await reminded(w, 2, '11:00');
    const p = some(people, 0);
    await says(w, p.phone, 'إلغاء');
    await says(w, p.phone, 'إلغاء');
    expect(await statusOf(p)).toBe('booked');
    expect(await repliesOf(p.card.id)).toEqual([['cancel_request', null]]);
    expect((await detail(p)).reply).toBe('cancel_requested');
    const reply = Reply.parse(await replyFor(w, p.card.id));
    expect(reply).toMatchObject({
      kind: 'cancel_request',
      handled: null,
      appointment: { state: 'booked', startsAt: p.card.start },
      patient: { id: p.id },
    });
    expect(reply.patient.name).toBeTruthy();
    expect(await noticeRows(w, 'cancel_request')).toHaveLength(1);
    await says(w, p.phone, 'تأكيد');
    expect(await statusOf(p)).toBe('confirmed');
    expect(await repliesOf(p.card.id)).toEqual([['cancel_request', 'confirmed']]);
  });

  it('any other words are unclear, told of once, and kept nowhere', async () => {
    const [p] = await reminded(w, 1, '11:00');
    if (!p) throw new Error('nobody');
    const words = 'هل يمكن أن آتي مع والدتي؟';
    await says(w, p.phone, words);
    await says(w, p.phone, 'ألو');
    expect(await statusOf(p)).toBe('booked');
    expect(await repliesOf(p.card.id)).toEqual([['unclear', null]]);
    expect((await detail(p)).reply).toBe('unclear');
    const { rows } = await su().execute<{ found: number }>(
      sql`select (select count(*) from message_reply r where to_jsonb(r)::text like '%والدتي%')
        + (select count(*) from audit_event a where a.data::text like '%والدتي%') as found`,
    );
    expect(Number(rows[0]?.found)).toBe(0);
  });

  it('is of the appointment it quotes, of the only one, and of none among several', async () => {
    const [parent, child] = await reminded(w, 2, '11:00', await family());
    if (!parent || !child) throw new Error('nobody');
    await says(w, parent.phone, 'تأكيد');
    for (const p of [parent, child]) {
      expect(await statusOf(p)).toBe('booked');
      expect(await repliesOf(p.card.id)).toEqual([['unclear', null]]);
    }
    // The last one sent is the child's: quoting it says whose.
    await says(w, parent.phone, 'تأكيد', lastKey(w, parent.phone));
    const states = [await statusOf(parent), await statusOf(child)];
    expect([...states].sort()).toEqual(['booked', 'confirmed']);
    // One is left without an answer, so a plain word is of it.
    await says(w, parent.phone, 'تأكيد');
    expect([await statusOf(parent), await statusOf(child)]).toEqual(['confirmed', 'confirmed']);
  });

  it('quoted from another phone it is nobody’s', async () => {
    const [p] = await reminded(w, 1, '11:00');
    const stranger = await person(w);
    if (!p) throw new Error('nobody');
    await says(w, stranger.phone, 'تأكيد', lastKey(w, p.phone));
    expect(await statusOf(p)).toBe('booked');
    expect(await repliesOf(p.card.id)).toEqual([]);
  });

  it('after a move or a cancellation it is late, and changes nothing', async () => {
    const people = await reminded(w, 2, '11:00');
    const [moved, cancelled] = [some(people, 0), some(people, 1)];
    const quoted = lastKey(w, moved.phone);
    await change(w, moved.card, { start: w.at(4, '15:00') });
    await change(w, cancelled.card, { cancel: true });
    await says(w, moved.phone, 'تأكيد', quoted);
    await says(w, cancelled.phone, 'تأكيد');
    // Asking to cancel what is cancelled says nothing new.
    await says(w, cancelled.phone, 'إلغاء');
    expect([await statusOf(moved), await statusOf(cancelled)]).toEqual(['booked', 'cancelled']);
    for (const p of [moved, cancelled]) {
      expect(await repliesOf(p.card.id)).toEqual([['late', null]]);
      expect((await detail(p)).reply).toBeNull();
      const { id } = await replyFor(w, p.card.id);
      expect(ok<Reply>(await close(id, 'seen')).handled?.outcome).toBe('seen');
    }
  });

  it('of a reminder that named another doctor it is late', async () => {
    const [p] = await reminded(w, 1, '11:00');
    if (!p) throw new Error('nobody');
    const quoted = lastKey(w, p.phone);
    ok(await reschedule(p, { doctorId: other.membershipId }));
    await says(w, p.phone, 'تأكيد', quoted);
    expect(await statusOf(p)).toBe('booked');
    expect(await repliesOf(p.card.id)).toEqual([['late', null]]);
  });

  it('after a visit it is of what is ahead, though nobody reminded them of it yet', async () => {
    const [p] = await reminded(w, 1, '11:00');
    if (!p) throw new Error('nobody');
    const next = await slotFor(w, p.id, 6, '10:00');
    await until(w, 1, '11:30');
    await says(w, p.phone, 'إلغاء');
    expect(await repliesOf(p.card.id)).toEqual([]);
    expect(await repliesOf(next.id)).toEqual([['unclear', null]]);
  });

  it('after the time it is late', async () => {
    const [p] = await reminded(w, 1, '11:00');
    if (!p) throw new Error('nobody');
    await until(w, 1, '11:30');
    await says(w, p.phone, 'تأكيد');
    expect(await statusOf(p)).toBe('booked');
    expect(await repliesOf(p.card.id)).toEqual([['late', null]]);
  });

  it('from who was never reminded it marks what is ahead, and else nothing', async () => {
    const p = await person(w);
    const card = await slotFor(w, p.id, 5, '09:00');
    await says(w, p.phone, 'إلغاء');
    expect(await repliesOf(card.id)).toEqual([['unclear', null]]);
    const nobody = await person(w);
    await says(w, nobody.phone, 'إلغاء');
    expect((await replyList(w)).items.some((r) => r.patient.id === nobody.id)).toBe(false);
  });
});

describe('a person decides', () => {
  it('accepts it in one step: cancelled, freed, and the patient told', async () => {
    const [p] = await reminded(w, 1, '12:00');
    if (!p) throw new Error('nobody');
    await says(w, p.phone, 'إلغاء');
    const reply = await replyFor(w, p.card.id);
    const res = await answerTo(p, 'cancel', reply.appointment.updatedAt, reply.id);
    const cancelled = CancelledAppointment.parse(ok(res));
    expect(cancelled.freed).toEqual({
      doctorId: w.doctor.membershipId,
      startsAt: p.card.start,
      minutes: 10,
    });
    expect(await repliesOf(p.card.id)).toEqual([['cancel_request', 'cancelled']]);
    expect((await messagesOf(p.id)).map((m) => m.event)).toContain('cancelled');
    const again = refused(
      await answerTo(p, 'cancel', reply.appointment.updatedAt, reply.id, second.cookie),
    );
    expect(again).toMatchObject({
      status: 409,
      code: 'reply_handled',
      replyHandled: { outcome: 'cancelled' },
    });
  });

  it('of two members one answers, and the other hears who', async () => {
    const [p] = await reminded(w, 1, '12:00');
    if (!p) throw new Error('nobody');
    await says(w, p.phone, 'إلغاء');
    const reply = await replyFor(w, p.card.id);
    const both = await Promise.all([
      close(reply.id, 'keep'),
      answerTo(p, 'cancel', reply.appointment.updatedAt, reply.id, second.cookie),
    ]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const lost = both.find((r) => r.statusCode === 409);
    const refusal = lost && refused(lost);
    expect(refusal).toMatchObject({ code: 'reply_handled' });
    const kept = both[0]?.statusCode === 200;
    expect(await statusOf(p)).toBe(kept ? 'booked' : 'cancelled');
  });

  it('keeps it: nothing is sent, the same command answers the same, the history says who', async () => {
    const [p] = await reminded(w, 1, '12:00');
    if (!p) throw new Error('nobody');
    await says(w, p.phone, 'إلغاء');
    const { id } = await replyFor(w, p.card.id);
    const before = await messagesOf(p.id);
    const commandId = randomUUID();
    expect(ok<Reply>(await close(id, 'keep', w.desk.cookie, commandId)).handled?.outcome).toBe(
      'kept',
    );
    expect((await close(id, 'keep', w.desk.cookie, commandId)).statusCode).toBe(200);
    expect(refused(await close(id, 'keep', second.cookie))).toMatchObject({
      status: 409,
      code: 'reply_handled',
      replyHandled: { outcome: 'kept' },
    });
    expect(await messagesOf(p.id)).toHaveLength(before.length);
    expect(await statusOf(p)).toBe('booked');
    const actions = (await detail(p)).history.map((h) => [h.action, h.actorKind]);
    expect(actions).toContainEqual(['cancel_requested', 'patient']);
    expect(actions).toContainEqual(['request_kept', 'member']);
  });

  it('confirms an unclear one after a call, and is refused the wrong answer', async () => {
    const people = await reminded(w, 2, '12:00');
    const [p, other] = [some(people, 0), some(people, 1)];
    await says(w, p.phone, 'نعم إن شاء الله');
    const { id, appointment } = await replyFor(w, p.card.id);
    expect((await close(id, 'keep')).statusCode).toBe(404);
    // Another appointment's reply answers nothing here.
    const wrong = await answerTo(other, 'confirm', other.card.updatedAt, id);
    expect(wrong.statusCode).toBe(404);
    ok(await answerTo(p, 'confirm', appointment.updatedAt, id));
    expect(await repliesOf(p.card.id)).toEqual([['unclear', 'confirmed']]);
    expect((await detail(p)).confirmedVia).toBe('phone');
  });

  it('another type at the same time leaves the request waiting', async () => {
    const type = await typeId(w, w.linked.owner.cookie, {
      name: 'متابعة قصيرة',
      durationMinutes: 10,
      bufferMinutes: 0,
    });
    const [p] = await reminded(w, 1, '12:00');
    if (!p) throw new Error('nobody');
    await says(w, p.phone, 'إلغاء');
    ok(await reschedule(p, { typeId: type }));
    expect(await repliesOf(p.card.id)).toEqual([['cancel_request', null]]);
  });

  it('whatever changes the appointment closes its reply', async () => {
    const people = await reminded(w, 3, '12:00');
    for (const p of people) await says(w, p.phone, 'إلغاء');
    const [moved, cancelled, passed] = [some(people, 0), some(people, 1), some(people, 2)];
    await change(w, moved.card, { start: w.at(4, '15:20') });
    await change(w, cancelled.card, { cancel: true });
    expect(await repliesOf(moved.card.id)).toEqual([['cancel_request', 'moved']]);
    expect(await repliesOf(cancelled.card.id)).toEqual([['cancel_request', 'cancelled']]);
    expect(await repliesOf(passed.card.id)).toEqual([['cancel_request', null]]);
    // Its time passed: nobody is asked any more.
    await until(w, 1, '12:40');
    const left = (await replyList(w)).items.map((r) => r.appointment.id);
    expect(left).not.toContain(passed.card.id);
  });
});
