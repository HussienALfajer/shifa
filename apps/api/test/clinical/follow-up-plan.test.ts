// Spec A-09 criterion 39 and the unbooked follow-ups of criterion 9 (slice A-09-03; contract row
// «المتابعة»): `PUT /clinical/visits/:id/follow-up` keeps when the patient should come again though
// nobody books it, before or after signing, without moving the visit's version; the last save
// wins; the newest of it and a bundle's proposal is what the visit and the unbooked list show.
import { randomUUID } from 'node:crypto';
import { PlanFollowUpResult } from '@shifa/contracts';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unbookedFollowUps } from '../../src/modules/clinical/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { DAY, type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { errorCode } from '../team/support.ts';
import { addBundle, applied, bundle, partsWith, undoBundle } from './bundles-support.ts';
import { bookOf, followUpBody } from './extras-support.ts';
import { visitFor } from './prescriptions-support.ts';
import { deleted, deleteEmptyOf } from './signing-support.ts';
import { clinicalAudit, signDirectly, visited, visitOf } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_9304);
  doctor = await w.doctor();
  other = await w.doctor();
}, 300_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const planRaw = (visitId: string, body: Record<string, unknown>, cookie = doctor.cookie) =>
  put(
    w.world.app,
    `/clinical/visits/${visitId}/follow-up`,
    { commandId: randomUUID(), ...body },
    cookie,
  );

const plan = async (visitId: string, body: Record<string, unknown>) => {
  const res = await planRaw(visitId, body);
  if (res.statusCode !== 200) throw new Error(`plan: ${String(res.statusCode)} ${res.body}`);
  return PlanFollowUpResult.parse(res.json()).plannedFollowUp;
};

const read = async (visitId: string) => visited(await visitOf(w, doctor.cookie, visitId));

/** The day the unbooked list gives the visit; null when it is not there. */
async function unbooked(visitId: string): Promise<string | null> {
  const { rows } = await superuserDb(workerDatabaseName()).execute<{ due_on: string }>(
    sql`select u.due_on::text as due_on from ${unbookedFollowUps()} u where u.visit_id = ${visitId}`,
  );
  expect(rows.length).toBeLessThanOrEqual(1);
  return rows[0]?.due_on ?? null;
}

const week = { interval: '1w', date: addDays(DAY, 7) };

describe('PUT /clinical/visits/:id/follow-up', () => {
  it('keeps the interval and its day for whoever opens the visit again', async () => {
    const { visitId } = await visitFor(w, doctor);
    const before = await read(visitId);
    expect(before.plannedFollowUp).toBeNull();
    expect(await unbooked(visitId)).toBeNull();
    expect(await plan(visitId, { interval: '1w' })).toEqual(week);
    const after = await read(visitId);
    expect(after.plannedFollowUp).toEqual(week);
    expect(after.version).toBe(before.version);
    expect(await unbooked(visitId)).toBe(week.date);

    // The last one wins; a day of one's own, then none.
    w.clock.advanceBy(1000);
    const own = { interval: 'other', date: addDays(DAY, 10) };
    expect(await plan(visitId, own)).toEqual(own);
    expect(await unbooked(visitId)).toBe(own.date);
    w.clock.advanceBy(1000);
    expect(await plan(visitId, { interval: null })).toBeNull();
    expect((await read(visitId)).plannedFollowUp).toBeNull();
    expect(await unbooked(visitId)).toBeNull();

    const audited = (await clinicalAudit(w.clinic.clinicId, 'clinical.follow_up_planned')).filter(
      (a) => a.targetId === visitId,
    );
    expect(audited.map((a) => a.data['interval'])).toEqual(['1w', 'other', null]);
    expect(audited[0]?.actorId).toBe(doctor.userId);
  });

  it('works after signing, and refuses a day not after the visit’s', async () => {
    const { visitId } = await visitFor(w, doctor);
    await signDirectly(visitId);
    expect(await plan(visitId, { interval: '1w' })).toEqual(week);
    for (const date of [DAY, addDays(DAY, -1)]) {
      const res = await planRaw(visitId, { interval: 'other', date });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({
        error: { details: [{ path: 'body.date', reason: 'past' }] },
      });
    }
    expect((await planRaw(visitId, { interval: 'other' })).statusCode).toBe(400);
    const none = await planRaw(visitId, { interval: 'other', date: '2027-02-31' });
    expect(none.statusCode).toBe(400);
    expect((await read(visitId)).plannedFollowUp).toEqual(week);
  });

  it('is something written: the visit is not among the empty ones until it is removed', async () => {
    const { visitId } = await visitFor(w, doctor);
    await plan(visitId, { interval: '1m' });
    const kept = await deleteEmptyOf(w, doctor.cookie, [visitId]);
    expect([kept.statusCode, errorCode(kept)]).toEqual([409, 'not_empty']);
    w.clock.advanceBy(1000);
    await plan(visitId, { interval: null });
    expect(deleted(await deleteEmptyOf(w, doctor.cookie, [visitId]))).toBe(1);
  });

  it('answers a repeated command once, and refuses it for anything else', async () => {
    const { visitId } = await visitFor(w, doctor);
    const commandId = randomUUID();
    expect(await plan(visitId, { commandId, interval: '1w' })).toEqual(week);
    w.clock.advanceBy(1000);
    const own = { interval: 'other', date: addDays(DAY, 12) };
    await plan(visitId, own);
    // Late: what stands now, not a second save.
    expect(await plan(visitId, { commandId, interval: '1w' })).toEqual(own);
    const taken = await planRaw(visitId, { commandId, interval: '2w' });
    expect([taken.statusCode, errorCode(taken)]).toEqual([409, 'command_id_taken']);
  });

  it('belongs to the visit’s doctor', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { tab } = await supportTabOn(w.world, w.clinic);
    for (const cookie of [other.cookie, w.desk.cookie, w.owner, tab]) {
      expect((await planRaw(visitId, { interval: '1w' }, cookie)).statusCode).toBe(403);
    }
    expect((await planRaw(randomUUID(), { interval: '1w' })).statusCode).toBe(404);
    const foreign = await w.world.clinic();
    expect([403, 404]).toContain(
      (await planRaw(visitId, { interval: '1w' }, foreign.owner.cookie)).statusCode,
    );
    expect((await read(visitId)).plannedFollowUp).toBeNull();
  });
});

describe('beside a plan bundle and a booking', () => {
  it('the newest counts, and an undone bundle gives back what stood before it', async () => {
    const { visitId } = await visitFor(w, doctor);
    const own = { interval: 'other', date: addDays(DAY, 10) };
    await plan(visitId, own);
    w.clock.advanceBy(1000);
    const made = bundle(
      await addBundle(w, doctor.cookie, `باقة ${randomUUID().slice(0, 8)}`, {
        parts: partsWith({ followUp: '1w' }),
      }),
    );
    const after = await applied(w, doctor.cookie, visitId, made.id);
    expect(after.followUp).toEqual(week);
    expect((await read(visitId)).plannedFollowUp).toEqual(week);
    expect(await unbooked(visitId)).toBe(week.date);
    const undone = await undoBundle(w, doctor.cookie, visitId, after.applicationId);
    expect(undone.statusCode).toBe(200);
    expect((await read(visitId)).plannedFollowUp).toEqual(own);
    expect(await unbooked(visitId)).toBe(own.date);
  });

  it('a booked follow-up leaves the unbooked list, the plan stays', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    await plan(visitId, { interval: '1w' });
    const body = followUpBody(
      w,
      { doctorId: doctor.membershipId, patientId, visitId },
      week.date,
      '10:00',
    );
    expect((await bookOf(w, doctor.cookie, body)).statusCode).toBe(201);
    expect(await unbooked(visitId)).toBeNull();
    expect((await read(visitId)).plannedFollowUp).toEqual(week);
  });
});
