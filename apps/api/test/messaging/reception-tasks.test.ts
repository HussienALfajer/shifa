// Spec A-09 criteria 20-22, 36, 37, 43, 53 (slice A-09-04; contract rows of «رسائل بانتظار
// الإرسال»): what did not go by itself is one list per branch, soonest first; two members on one row;
// done by WhatsApp or a call, put aside, undone until its time; a row closes by itself; reminded
// without an answer is a list of its own; a support session reads no name, phone or text.
import { randomUUID } from 'node:crypto';
import type { MessageSentAgain, Task } from '@shifa/contracts';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { openPractitionerLimit } from '../appointments/support.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  attemptsOf,
  call,
  change,
  type EngineWorld,
  engineWorld,
  HOUR,
  messageOf,
  type Person,
  person,
  slotFor,
  standing,
  tasksOf,
  textsTo,
  until,
  writes,
} from './engine-support.ts';
import {
  command,
  finish,
  mustTask,
  noticeRows,
  noticesOf,
  ok,
  onTask,
  refused,
  reminded,
  says,
  sendAgain,
  take,
  taskCount,
  taskList,
  taskOf,
  timeAt,
} from './reception-support.ts';

let w: EngineWorld;
let second: { cookie: string; membershipId: string };
let elsewhere: { cookie: string };
/** Receives patients and treats some: held to their own when the clinic says so. */
let both: { cookie: string };
let tab: string;
let slots = 0;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_41);
  second = await activeMember(w, w.linked, [{ role: 'receptionist', branchId: null }]);
  const branchId = await addBranch(w.linked.clinicId);
  elsewhere = await activeMember(w, w.linked, [{ role: 'receptionist', branchId }]);
  await openPractitionerLimit(w, w.linked.clinicId);
  both = await activeMember(w, w.linked, [
    { role: 'receptionist', branchId: null },
    { role: 'doctor', branchId: null },
  ]);
  ({ tab } = await supportTabOn(w, w.linked));
}, 180_000);
afterAll(async () => {
  await w.close();
});
afterEach(() => {
  w.clinics.sendMode = 'ok';
});

/** Someone whose booking was moved, who never wrote, or wrote `word`: a `moved` task. */
async function moved(word?: string, days = 5): Promise<Person & { appointmentId: string }> {
  const p = await person(w, word !== undefined);
  if (word !== undefined) await writes(w, p.phone, word);
  slots += 1;
  const time = timeAt(8 * 60 + slots * 10);
  const card = await slotFor(w, p.id, days, time);
  const start = new Date(Date.parse(card.start) + 24 * HOUR).toISOString();
  await change(w, card, { start });
  await w.round();
  return { ...p, appointmentId: card.id };
}

describe('the list', () => {
  it('has a row for each reason, soonest first, with what a member needs', async () => {
    const never = await moved();
    const stopped = await moved('إيقاف');
    w.clinics.sendMode = 'fault';
    const failed = await moved('مرحبا', 4);
    await w.drain();
    w.clinics.sendMode = 'error463';
    const list = await taskList(w);
    const rows = [failed, never, stopped].map((p) => list.items.find((t) => t.patient.id === p.id));
    expect(rows.map((r) => [r?.event, r?.reason, r?.callOnly])).toEqual([
      ['moved', 'failed', false],
      ['moved', 'no_opt_in', false],
      ['moved', 'opted_out', true],
    ]);
    const times = list.items.map((t) => t.appointment?.startsAt ?? '');
    expect(times).toEqual([...times].sort());
    const row = rows[1];
    if (!row) throw new Error('no row');
    expect(row).toMatchObject({
      phone: never.phone,
      taken: null,
      dueDate: null,
      version: 1,
      allowed: ['open', 'done', 'dismiss'],
    });
    expect(row.patient.name).toBeTruthy();
    expect(row.appointment?.doctorName).toBeTruthy();
    expect(row.text).toContain(row.appointment?.doctorName ?? '-');
    expect(row.closesAt).toBe(row.appointment?.startsAt);
    // Who wants no messages is called: no text, nothing to open.
    expect(rows[2]).toMatchObject({ text: null, allowed: ['done', 'dismiss'] });
    expect(list.whatsapp).toBe('linked');
  });

  it('counts by filter, and in the menu', async () => {
    const list = await taskList(w);
    const calls = await taskList(w, w.desk.cookie, 'call');
    const byHand = await taskList(w, w.desk.cookie, 'whatsapp');
    expect(calls.items.every((t) => t.callOnly)).toBe(true);
    expect(byHand.items.some((t) => t.callOnly)).toBe(false);
    expect(list.counts).toEqual({
      all: list.items.length,
      call: calls.items.length,
      whatsapp: byHand.items.length,
      no_reply: 0,
    });
    expect(await taskCount(w)).toBe(list.counts.all);
  });

  it('is of a branch the member works in', async () => {
    const p = await moved();
    const task = await mustTask(w, p);
    const url = `/messaging/tasks?branchId=${w.linked.branchId}`;
    expect(refused(await call(w.app, 'GET', url, elsewhere.cookie))).toMatchObject({
      status: 403,
      code: 'branch_not_held',
    });
    const res = await take(w, elsewhere.cookie, task);
    expect(refused(res)).toMatchObject({ status: 403, code: 'branch_not_held' });
  });

  it('shows a support session states only, and lets it change nothing', async () => {
    const p = await moved();
    const list = await taskList(w, tab);
    expect(list.items.length).toBeGreaterThan(0);
    for (const t of list.items) {
      expect([t.patient.name, t.phone, t.text, t.appointment?.doctorName, t.allowed]).toEqual([
        null,
        null,
        null,
        null,
        [],
      ]);
    }
    const task = await mustTask(w, p);
    const res = await finish(w, tab, task.id, 'call');
    expect(refused(res)).toMatchObject({ status: 403, code: 'support_read_only' });
  });
});

describe('two members on one row', () => {
  it('see who took it; it is taken over, and given back only by who has it', async () => {
    const p = await moved();
    const task = await mustTask(w, p);
    const mine = ok<Task>(await take(w, w.desk.cookie, task));
    expect(mine.taken?.memberId).toBe(w.desk.membershipId);
    expect(mine.version).toBe(task.version + 1);
    // Again changes nothing.
    expect(ok<Task>(await take(w, w.desk.cookie, task)).version).toBe(mine.version);

    const refusal = refused(await take(w, second.cookie, task));
    expect(refusal).toMatchObject({
      status: 409,
      code: 'taken',
      taken: { memberId: w.desk.membershipId, at: mine.taken?.at },
    });
    expect((await taskOf(w, p, 'all', second.cookie))?.allowed).toEqual(['take_over']);
    for (const res of [
      await finish(w, second.cookie, task.id, 'call'),
      await command(w, second.cookie, task.id, 'dismiss'),
      await onTask(w, second.cookie, 'DELETE', task.id, 'taken'),
    ]) {
      expect(refused(res)).toMatchObject({ status: 409, code: 'taken' });
    }

    const over = ok<Task>(await take(w, second.cookie, task, true));
    expect(over.taken?.memberId).toBe(second.membershipId);
    expect((await taskOf(w, p))?.allowed).toEqual(['take_over']);
    const back = ok<Task>(await onTask(w, second.cookie, 'DELETE', task.id, 'taken'));
    expect(back).toMatchObject({ taken: null, allowed: ['open', 'done', 'dismiss'] });
    expect(refused(await take(w, w.desk.cookie, task))).toMatchObject({ code: 'stale' });
  });

  it('one at a time: only the first of two done counts', async () => {
    const task = await mustTask(w, await moved());
    const both = await Promise.all([
      finish(w, w.desk.cookie, task.id, 'whatsapp'),
      finish(w, second.cookie, task.id, 'call'),
    ]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const lost = both.find((r) => r.statusCode === 409);
    expect(lost && refused(lost)).toMatchObject({ code: 'task_closed' });
  });
});

describe('dealt with', () => {
  it('sent by hand it stands as such, with the member and the wording; once per command', async () => {
    const p = await moved();
    const task = await mustTask(w, p);
    const commandId = randomUUID();
    const done = ok<Task>(await finish(w, w.desk.cookie, task.id, 'whatsapp', commandId));
    expect(done.allowed).toEqual(['reopen']);
    const again = ok<Task>(await finish(w, w.desk.cookie, task.id, 'whatsapp', commandId));
    expect(again.version).toBe(done.version);
    expect(await taskOf(w, p)).toBeUndefined();
    const row = await messageOf(p.id, 'moved');
    expect([row.state, row.channel, row.reason, row.wordingVersion]).toEqual([
      'manual',
      'manual',
      null,
      0,
    ]);
    expect(row.sentAt).not.toBeNull();
    expect((await attemptsOf(row.id)).map((a) => [a.channel, a.state])).toEqual([
      ['manual', 'sent'],
    ]);
    expect(refused(await finish(w, second.cookie, task.id, 'call'))).toMatchObject({
      status: 409,
      code: 'task_closed',
    });
  });

  it('put aside it is not sent, and undone it waits again', async () => {
    const p = await moved();
    const task = await mustTask(w, p);
    ok(await command(w, w.desk.cookie, task.id, 'dismiss'));
    expect(await standing(p.id)).toContainEqual(['moved', 'dropped', 'dismissed']);
    expect(await taskOf(w, p)).toBeUndefined();
    const back = ok<Task>(await command(w, second.cookie, task.id, 'reopen'));
    expect(back).toMatchObject({ taken: null, reason: 'no_opt_in' });
    expect(await standing(p.id)).toContainEqual(['moved', 'manual', 'no_opt_in']);
    expect(await taskOf(w, p)).toBeDefined();
    // Called, then undone: as if nobody had.
    ok(await finish(w, w.desk.cookie, task.id, 'call'));
    expect(await standing(p.id)).toContainEqual(['moved', 'called', null]);
    ok(await command(w, w.desk.cookie, task.id, 'reopen'));
    expect(await standing(p.id)).toContainEqual(['moved', 'manual', 'no_opt_in']);
  });

  it('put aside, the appointment may still be messaged', async () => {
    const p = await moved();
    const task = await mustTask(w, p);
    ok(await command(w, w.desk.cookie, task.id, 'dismiss'));
    const again = ok<MessageSentAgain>(await sendAgain(w, p.appointmentId, 'moved'));
    expect(again.task?.reason).toBe('no_opt_in');
    expect(again.message).toMatchObject({ event: 'moved', state: 'manual' });
    expect(refused(await sendAgain(w, p.appointmentId, 'moved'))).toMatchObject({
      status: 409,
      code: 'already_waiting',
    });
    // Undone now, the patient would be told twice.
    expect(refused(await command(w, w.desk.cookie, task.id, 'reopen'))).toMatchObject({
      status: 409,
      code: 'task_closed',
    });
  });

  it('is not undone once its time has passed', async () => {
    const p = await person(w, false);
    const card = await slotFor(w, p.id, 3, '15:00');
    await change(w, card, { start: w.at(1, '15:50') });
    await w.round();
    const task = await mustTask(w, p);
    ok(await command(w, w.desk.cookie, task.id, 'dismiss'));
    await until(w, 1, '15:51');
    expect(refused(await command(w, w.desk.cookie, task.id, 'reopen'))).toMatchObject({
      status: 409,
      code: 'task_closed',
    });
  });
});

describe('a row closes by itself', () => {
  it('when its reason goes, when its time passes, and the branch is told once before', async () => {
    const gone = await person(w, false);
    const card = await slotFor(w, gone.id, 3, '13:00');
    const there = await change(w, card, { start: w.at(2, '13:10') });
    await w.round();
    expect(await taskOf(w, gone)).toBeDefined();
    await change(w, there, { cancel: true });
    expect((await tasksOf(gone.id)).at(0)).toEqual(['moved', 'no_opt_in', 'closed']);

    const near = await person(w, false);
    const soon = await slotFor(w, near.id, 3, '14:00');
    await change(w, soon, { start: w.at(1, '14:10') });
    await w.round();
    const task = await mustTask(w, near);
    await until(w, 1, '12:05');
    await w.round();
    expect(await noticeRows(w, 'tasks_due')).toEqual([]);
    await until(w, 0, '12:15');
    await w.round();
    await w.round();
    const [told, ...more] = await noticeRows(w, 'tasks_due');
    expect(more).toEqual([]);
    expect([told?.count, told?.soonestAt?.toISOString()]).toEqual([1, task.closesAt]);
    const bell = (await noticesOf(w, second.cookie)).items.find((n) => n.kind === 'tasks_due');
    expect(bell).toMatchObject({ count: 1, subject: { startsAt: task.closesAt } });
    // Not told to whoever sends no messages, nor in another branch.
    for (const cookie of [w.doctor.cookie, elsewhere.cookie]) {
      expect((await noticesOf(w, cookie)).items).toEqual([]);
    }

    await until(w, 0, '14:11');
    expect(await taskOf(w, near)).toBeUndefined();
    expect(refused(await take(w, w.desk.cookie, task))).toMatchObject({ code: 'task_closed' });
    await w.round();
    expect((await tasksOf(near.id)).at(-1)).toEqual(['moved', 'no_opt_in', 'closed']);
    expect(await standing(near.id)).toContainEqual(['moved', 'dropped', 'expired']);
  });

  it('when the patient turns the messages on: it leaves by itself', async () => {
    const p = await moved();
    const taken = await moved();
    ok(await take(w, w.desk.cookie, await mustTask(w, taken)));
    await writes(w, p.phone, 'اشتراك');
    await writes(w, taken.phone, 'اشتراك');
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
    expect(await taskOf(w, p)).toBeUndefined();
    // A member has it in hand: it is theirs.
    expect(textsTo(w, taken.phone)).toEqual([]);
    expect(await taskOf(w, taken)).toBeDefined();
  });

  it('never both by itself and by hand, whoever is first', async () => {
    for (let i = 0; i < 4; i += 1) {
      const p = await moved();
      const { id } = await mustTask(w, p);
      const [byHand] = await Promise.all([
        finish(w, w.desk.cookie, id, 'whatsapp'),
        writes(w, p.phone, 'اشتراك'),
      ]);
      await w.drain();
      expect(textsTo(w, p.phone)).toHaveLength(byHand.statusCode === 200 ? 0 : 1);
    }
  });
});

describe('reminded, no answer', () => {
  it('is a list apart, for a call; an answer, a confirmation or a call takes it out', async () => {
    const people = await reminded(w, 4, '11:00');
    const [silent, called, answered, confirmed] = people;
    if (!silent || !called || !answered || !confirmed) throw new Error('nobody');
    const list = await taskList(w, w.desk.cookie, 'no_reply');
    expect(list.items.map((t) => t.patient.id)).toEqual(people.map((p) => p.id));
    expect(list.counts.no_reply).toBe(4);
    expect(await taskCount(w)).toBe(list.counts.all);
    expect(list.items[0]).toMatchObject({
      reason: 'no_reply',
      callOnly: true,
      text: null,
      version: 0,
      allowed: ['done', 'dismiss'],
    });

    const row = await mustTask(w, called, 'no_reply');
    const mine = ok<Task>(await take(w, w.desk.cookie, row));
    expect(mine.taken?.memberId).toBe(w.desk.membershipId);
    expect(refused(await take(w, second.cookie, row))).toMatchObject({ code: 'taken' });
    ok(await finish(w, w.desk.cookie, row.id, 'call'));
    // Its reminder was sent, and stays so.
    expect((await messageOf(called.id, 'reminder')).state).toBe('sent');
    await says(w, answered.phone, 'سأتأخر قليلًا');
    const confirm = await call(
      w.app,
      'POST',
      `/appointments/${confirmed.card.id}/confirm`,
      w.desk.cookie,
      { channel: 'phone', expectedUpdatedAt: confirmed.card.updatedAt },
    );
    expect(confirm.statusCode, confirm.body).toBe(200);
    const left = await taskList(w, w.desk.cookie, 'no_reply');
    expect(left.items.map((t) => t.patient.id)).toEqual([silent.id]);
    ok(await command(w, w.desk.cookie, mine.id, 'reopen'));
    expect(await taskOf(w, called, 'no_reply')).toBeDefined();
  });
});

describe('a chart the member may not see', () => {
  it('has no row, no count and no task', async () => {
    const p = await moved();
    const task = await mustTask(w, p);
    expect(await taskOf(w, p, 'all', both.cookie)).toBeDefined();
    await setMyPatientsOnly(w, w.linked, true);
    expect(await taskList(w, both.cookie)).toMatchObject({ items: [], counts: { all: 0 } });
    expect(await taskCount(w, both.cookie)).toBe(0);
    expect((await finish(w, both.cookie, task.id, 'call')).statusCode).toBe(404);
    expect(await taskOf(w, p)).toBeDefined();
    await setMyPatientsOnly(w, w.linked, false);
  });
});
