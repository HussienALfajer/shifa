// Spec A-05 criterion 21 (slice A-05-08; contract row "Changes since"): after a snapshot, the
// changes since its cursor in commit order bring a device's store to what a fresh snapshot holds
// (arrival, no-show, a walk-in with a new chart, a cancellation, a reschedule out of today, a chart
// edit; cards, counters, appointments and charts compared). Nothing changed: no changes and the
// same cursor. Another branch's or clinic's writes are not in them. A cursor of another day,
// branch or clinic, a number never given or one older than the changes kept answers 410
// `cursor_too_old`. `queue.offline` only.
import { patient } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cancel, detail, ok, reschedule } from '../appointments/lifecycle-support.ts';
import { booked, chartId, workEveryDay } from '../appointments/support.ts';
import {
  arrived,
  at,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moved,
  moveTo,
  NEXT_DAY,
  noShowOf,
  queueBooking,
  slotAt,
  ZONE,
} from '../queue/support.ts';
import { added, walkInBody, walkInOf } from '../queue/walk-in-support.ts';
import { patch } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import { apply, changesOf, changesSince, cursorWith, plain, snapshot, storeOf } from './support.ts';

let w: DayWorld;
let samer: Member;
let nour: Member;
let other = '';
let lina: Member;
let refused: Member;
const ids = { a: '', b: '', c: '', d: '', q: '' };

beforeAll(async () => {
  w = await dayWorld(2026_12_82);
  samer = await w.doctor();
  nour = await w.doctor();
  other = await addBranch(w.clinic.clinicId, 'فرع الفرقان');
  const zone = await patch(w.world.app, `/branches/${other}`, { timeZone: ZONE }, w.owner);
  if (zone.statusCode !== 200) throw new Error(`zone: ${zone.body}`);
  lina = await w.member('doctor');
  await workEveryDay(w.world, w.owner, lina.membershipId, other, { stepMinutes: 10 });
  ids.a = (await slotAt(w, samer.membershipId, '09:00')).id;
  ids.b = (await slotAt(w, samer.membershipId, '09:30')).id;
  ids.c = (await slotAt(w, samer.membershipId, '10:00')).id;
  ids.d = (await slotAt(w, nour.membershipId, '10:00')).id;
  ids.q = (await queueBooking(w, samer.membershipId)).id;
  // A doctor without `queue.offline`, made before the clock moves (queue/support.ts `dayWorld`).
  refused = await w.member('doctor');
  await moveTo(w, '09:10');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('GET /offline/changes', () => {
  it('brings a snapshot to what a fresh snapshot holds', async () => {
    const first = await snapshot(w);
    await arrived(w, ids.a);
    moved(await noShowOf(w.world.app, w.desk.cookie, ids.b, command(w.clock)));
    const walkIn = added(await walkInOf(w, w.desk.cookie, walkInBody(w, nour.membershipId)));
    const c = await detail(w.world.app, w.owner, ids.c);
    ok(
      await cancel(w.world.app, w.owner, ids.c, {
        reason: 'other',
        expectedUpdatedAt: c.updatedAt,
      }),
    );
    const d = await detail(w.world.app, w.owner, ids.d);
    ok(
      await reschedule(w.world.app, w.owner, ids.d, {
        doctorId: nour.membershipId,
        typeId: w.typeId,
        start: at(NEXT_DAY, '10:00'),
        expectedUpdatedAt: d.updatedAt,
      }),
    );
    // A chart edit (written as the superuser: its change is noted at commit all the same).
    const chartOfA = first.appointments.find((x) => x.id === ids.a)?.patientId ?? '';
    await superuserDb(workerDatabaseName())
      .update(patient)
      .set({ givenName: 'سلمى' })
      .where(eq(patient.id, chartOfA));

    const { changes, cursor } = await changesSince(w, first.cursor);
    expect(cursor).not.toBe(first.cursor);
    const fresh = await snapshot(w);
    expect(plain(apply(storeOf(first), changes))).toEqual(plain(storeOf(fresh)));
    // The walk-in's chart arrives as a chart, the rescheduled booking leaves today.
    expect(changes).toContainEqual(
      expect.objectContaining({ entity: 'patient', id: walkIn.patient.id, op: 'upsert' }),
    );
    expect(changes).toContainEqual({ entity: 'appointment', id: ids.d, op: 'delete', data: null });
    const renamed = changes.find((x) => x.entity === 'patient' && x.id === chartOfA);
    const name = renamed?.data && 'displayName' in renamed.data ? renamed.data.displayName : '';
    expect(name).toContain('سلمى');
  });

  it('answers no changes and the same cursor when nothing changed', async () => {
    const snap = await snapshot(w);
    const res = await changesSince(w, snap.cursor);
    expect(res.changes).toEqual([]);
    expect(res.cursor).toBe(snap.cursor);
    expect(res.more).toBe(false);
  });

  it('leaves out another branch’s and another clinic’s writes', async () => {
    const snap = await snapshot(w);
    const away = await booked(w.world.app, w.owner, {
      patientId: await chartId(w.world, w.clinic),
      branchId: other,
      doctorId: lina.membershipId,
      typeId: w.typeId,
      start: at(DAY, '11:00'),
    });
    const clinic = await w.world.clinic();
    await chartId(w.world, clinic);
    const res = await changesSince(w, snap.cursor);
    expect(JSON.stringify(res.changes)).not.toContain(away.id);
    expect(JSON.stringify(res.changes)).not.toContain(away.patient.id);
    expect(res.changes).toEqual([]);
  });

  it('answers 410 cursor_too_old for another day, branch or number, or a cursor never given', async () => {
    const snap = await snapshot(w);
    const bad = [
      cursorWith(snap.cursor, 0, NEXT_DAY),
      cursorWith(snap.cursor, 1, other),
      cursorWith(snap.cursor, 2, '999999999'),
      cursorWith(snap.cursor, 2, '-1'),
      'not-a-cursor',
    ];
    for (const since of bad) {
      const res = await changesOf(w, w.desk.cookie, since);
      expect(res.statusCode, since).toBe(410);
      expect(errorOf(res).code).toBe('cursor_too_old');
    }
  });

  it('answers 410 once the changes after a cursor are no longer kept', async () => {
    const snap = await snapshot(w);
    await arrived(w, ids.q);
    // Prune as a snapshot 37 h from now would (the changes are 36 h old by then).
    await superuserDb(workerDatabaseName()).execute(
      sql`update offline_change set created_at = created_at - interval '37 hours'`,
    );
    await snapshot(w);
    const res = await changesOf(w, w.desk.cookie, snap.cursor);
    expect(res.statusCode).toBe(410);
    expect(errorOf(res).code).toBe('cursor_too_old');
  });

  it('is for queue.offline only', async () => {
    const snap = await snapshot(w);
    const res = await changesOf(w, refused.cookie, snap.cursor);
    expect(res.statusCode).toBe(403);
    const clinic = await w.world.clinic();
    expect((await changesOf(w, w.desk.cookie, snap.cursor, clinic.branchId)).statusCode).toBe(404);
  });
});
