// Spec A-09 criteria 9, 39 (slice A-09-04; contract rows of «متابعات لم تُحجز»): the follow-ups a
// doctor set and nobody booked, from three days before their day to fourteen after it, without a
// word of the note; reminded only when a member asks, once, and never who wants no messages.
import { randomUUID } from 'node:crypto';
import { FollowUpList, type FollowUpsReminded } from '@shifa/contracts';
import { patientTreatingDoctor, visit, visitFollowUpPlan } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openPractitionerLimit } from '../appointments/support.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  call,
  type EngineWorld,
  engineWorld,
  HOUR,
  later,
  type Person,
  person,
  slotFor,
  standing,
  su,
  switched,
  textsTo,
  writes,
} from './engine-support.ts';
import { mustTask, ok, refused } from './reception-support.ts';

let w: EngineWorld;
let elsewhere: { cookie: string };
let both: { cookie: string };
let tab: string;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_44);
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

/** A visit whose doctor wants the patient back `days` from today. */
async function planned(days: number, p?: Person): Promise<Person & { visitId: string }> {
  const who = p ?? (await person(w));
  const visitId = randomUUID();
  const tenantId = w.linked.clinicId;
  await su().insert(visit).values({
    tenantId,
    id: visitId,
    patientId: who.id,
    doctorMemberId: w.doctor.membershipId,
    branchId: w.linked.branchId,
    typeId: w.type,
    templateUrl: 'https://shifa.example/templates/synthetic',
    templateVersion: 1,
  });
  await su()
    .insert(visitFollowUpPlan)
    .values({
      tenantId,
      visitId,
      interval: 'other',
      dueOn: w.day(days),
      setBy: randomUUID(),
      setAt: w.clock.now(),
    });
  return { ...who, visitId };
}

const list = async (cookie = w.desk.cookie): Promise<FollowUpList> =>
  FollowUpList.parse(
    ok(await call(w.app, 'GET', `/messaging/follow-ups?branchId=${w.linked.branchId}`, cookie)),
  );

const find = async (visitId: string) => (await list()).items.find((f) => f.visitId === visitId);

const remindRaw = (visitIds: string[], commandId: string = randomUUID(), cookie = w.desk.cookie) =>
  call(w.app, 'POST', '/messaging/follow-ups/remind', cookie, { commandId, visitIds });

const remind = async (visitIds: string[], commandId?: string): Promise<FollowUpsReminded> =>
  ok(await remindRaw(visitIds, commandId));

describe('the list', () => {
  it('goes from three days before to fourteen after, soonest day first', async () => {
    const byDay = new Map<number, string>();
    for (const days of [4, 3, 0, -14, -15]) byDay.set(days, (await planned(days)).visitId);
    const { items, total, eventOn } = await list();
    expect(items.map((f) => f.visitId)).toEqual([-14, 0, 3].map((d) => byDay.get(d)));
    expect(items.map((f) => f.overdueDays)).toEqual([14, 0, -3]);
    expect([total, eventOn]).toEqual([3, true]);
    expect(items[0]).toMatchObject({ optIn: 'on', lastReminder: null, remindable: true });
    expect(items[0]?.patient.name).toBeTruthy();
    expect(items[0]?.phone).toMatch(/^\+963/);
    expect(items[0]?.fileNumber).toBeGreaterThan(0);
    expect(items[0]?.doctorId).toBe(w.doctor.membershipId);
    // Ids, names, days, states, and what calling and booking need; never a word of the visit.
    expect(Object.keys(items[0] ?? {}).sort()).toEqual([
      'date',
      'doctorId',
      'doctorName',
      'fileNumber',
      'lastReminder',
      'optIn',
      'overdueDays',
      'patient',
      'phone',
      'remindable',
      'visitId',
    ]);
  });

  it('loses one that is booked', async () => {
    const p = await planned(2);
    expect(await find(p.visitId)).toBeDefined();
    await slotFor(w, p.id, 2, '09:00');
    expect(await find(p.visitId)).toBeUndefined();
    expect((await remind([p.visitId])).skipped).toEqual([{ visitId: p.visitId, reason: 'booked' }]);
  });

  it('comes in pages of fifty, each row once; a cursor of nobody’s making is refused', async () => {
    const p = await person(w);
    for (let i = 0; i < 52; i += 1) await planned(i % 2 === 0 ? 1 : 2, p);
    const url = `/messaging/follow-ups?branchId=${w.linked.branchId}`;
    const first = await list();
    expect(first.items).toHaveLength(50);
    const next = encodeURIComponent(first.nextCursor ?? '');
    const second = FollowUpList.parse(
      ok(await call(w.app, 'GET', `${url}&cursor=${next}`, w.desk.cookie)),
    );
    expect(second.nextCursor).toBeNull();
    const ids = [...first.items, ...second.items].map((f) => f.visitId);
    expect(new Set(ids).size).toBe(first.total);
    expect(ids).toHaveLength(first.total);
    const wrong = await call(w.app, 'GET', `${url}&cursor=abc`, w.desk.cookie);
    expect(refused(wrong)).toMatchObject({ status: 400, code: 'validation_failed' });
    // Booked with the doctor, they are all gone.
    await slotFor(w, p.id, 2, '09:50');
    expect((await list()).total).toBe(first.total - 52);
  });

  it('is of the member’s branch and charts; a support session reads no name', async () => {
    const p = await planned(1);
    const url = `/messaging/follow-ups?branchId=${w.linked.branchId}`;
    expect((await call(w.app, 'GET', url, elsewhere.cookie)).statusCode).toBe(403);
    expect((await call(w.app, 'GET', url, w.doctor.cookie)).statusCode).toBe(403);
    expect(refused(await remindRaw([p.visitId], randomUUID(), elsewhere.cookie))).toMatchObject({
      status: 403,
      code: 'branch_not_held',
    });
    const seen = await list(tab);
    expect(seen.items.length).toBeGreaterThan(0);
    for (const f of seen.items) {
      const { patient, doctorName, phone, fileNumber } = f;
      expect([patient.name, doctorName, phone, fileNumber]).toEqual([null, null, null, null]);
    }
    expect(refused(await remindRaw([p.visitId], randomUUID(), tab))).toMatchObject({
      status: 403,
      code: 'support_read_only',
    });
    await setMyPatientsOnly(w, w.linked, true);
    await su().delete(patientTreatingDoctor).where(eq(patientTreatingDoctor.patientId, p.id));
    const held = await list(both.cookie);
    expect(held.items.some((f) => f.visitId === p.visitId)).toBe(false);
    const hidden = ok<FollowUpsReminded>(await remindRaw([p.visitId], randomUUID(), both.cookie));
    expect(hidden).toEqual({
      queued: 0,
      manual: 0,
      skipped: [{ visitId: p.visitId, reason: 'booked' }],
    });
    await setMyPatientsOnly(w, w.linked, false);
  });
});

describe('the reminder', () => {
  it('leaves only when asked, once per command, and not again for days', async () => {
    const p = await planned(1);
    await w.drain();
    expect(textsTo(w, p.phone)).toEqual([]);
    const commandId = randomUUID();
    expect(await remind([p.visitId, p.visitId], commandId)).toEqual({
      queued: 1,
      manual: 0,
      skipped: [],
    });
    expect(await remind([p.visitId], commandId)).toMatchObject({ queued: 1, skipped: [] });
    expect(await standing(p.id)).toEqual([['follow_up', 'waiting', null]]);
    await w.drain();
    const [text, ...more] = textsTo(w, p.phone);
    expect(more).toEqual([]);
    expect(text).toContain('موظف تجريبي');
    expect(await find(p.visitId)).toMatchObject({
      remindable: false,
      lastReminder: { state: 'sent' },
    });
    expect(await remind([p.visitId])).toMatchObject({
      queued: 0,
      skipped: [{ visitId: p.visitId, reason: 'reminded_recently' }],
    });
    await later(w, 4 * 24 * HOUR + HOUR);
    expect((await find(p.visitId))?.remindable).toBe(true);
    expect((await remind([p.visitId])).queued).toBe(1);
  });

  it('is a task for who never wrote, and nothing for who wants none', async () => {
    const never = await planned(1, await person(w, false));
    const stopped = await planned(1);
    await writes(w, stopped.phone, 'إيقاف');
    expect((await find(stopped.visitId))?.optIn).toBe('stopped');
    expect(await remind([never.visitId, stopped.visitId])).toEqual({
      queued: 0,
      manual: 1,
      skipped: [{ visitId: stopped.visitId, reason: 'opted_out' }],
    });
    const task = await mustTask(w, never);
    expect(task).toMatchObject({
      event: 'follow_up',
      reason: 'no_opt_in',
      appointment: null,
      dueDate: w.day(1),
    });
    expect(task.text).toBeTruthy();
    // Booked meanwhile: there is nothing to remind of.
    await slotFor(w, never.id, 3, '09:30');
    await w.round();
    expect(
      (
        await call(w.app, 'POST', `/messaging/tasks/${task.id}/done`, w.desk.cookie, {
          commandId: randomUUID(),
          way: 'call',
        })
      ).statusCode,
    ).toBe(409);
  });

  it('is not sent once the clinic switched it off', async () => {
    const p = await planned(1);
    await switched(w, 'follow_up', false);
    expect((await list()).eventOn).toBe(false);
    expect((await remind([p.visitId])).skipped).toEqual([
      { visitId: p.visitId, reason: 'event_off' },
    ]);
    await switched(w, 'follow_up', true);
  });
});
