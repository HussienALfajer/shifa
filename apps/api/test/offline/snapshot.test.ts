// Spec A-05 criterion 21 (slice A-05-08; contract row "Keep today on the device"): a reception
// device downloads its branch's today: each doctor's card as `GET /queue/today` answers it, today's
// appointments of every status (cancelled ones with no queue), their charts with the no-show count,
// the doctors, rooms, types, settings and each occurrence's next ticket number, with the session's
// device and a cursor. Nothing of tomorrow, of another branch or of another clinic. `queue.offline`
// only: the owner, receptionist and assistant; a doctor or the accountant 403, a role held in
// another branch only 403 `branch_not_held`, another clinic's branch 404. One audit row per
// download, ids and counts only.
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cancel, detail, ok } from '../appointments/lifecycle-support.ts';
import { booked, chartId, workEveryDay } from '../appointments/support.ts';
import {
  activeMember,
  arrived,
  at,
  bareMember,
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
  registered,
  slotAt,
  today,
  ZONE,
} from '../queue/support.ts';
import { patch } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import { snapshot, snapshotOf } from './support.ts';

let w: DayWorld;
let samer: Member;
let other = '';
let elsewhere = '';
const ids = { a: '', b: '', c: '', q: '', tomorrow: '', away: '', cancelled: '' };
const patients = { a: '' };
const roles = new Map<string, Member>();
let bare: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_81);
  samer = await w.doctor();
  // Another branch with its own doctor and booking: never in this branch's snapshot.
  other = await addBranch(w.clinic.clinicId, 'فرع العزيزية');
  const zone = await patch(w.world.app, `/branches/${other}`, { timeZone: ZONE }, w.owner);
  if (zone.statusCode !== 200) throw new Error(`zone: ${zone.body}`);
  const lina = await w.member('doctor');
  await workEveryDay(w.world, w.owner, lina.membershipId, other, { stepMinutes: 10 });
  elsewhere = (await activeMember(w.world, w.clinic, [{ role: 'receptionist', branchId: other }]))
    .cookie;
  w.cookies.add(elsewhere);
  // Members are made before the clock moves (queue/support.ts `dayWorld`).
  for (const role of ['doctor', 'accountant', 'assistant'] as const) {
    roles.set(role, await w.member(role));
  }
  // A-05-13: a receptionist whose session has no device yet (the world binds one to the desk's).
  bare = await bareMember(w, 'receptionist');
  const a = await slotAt(w, samer.membershipId, '09:00');
  ids.a = a.id;
  patients.a = a.patient.id;
  ids.b = (await slotAt(w, samer.membershipId, '09:30')).id;
  ids.c = (await slotAt(w, samer.membershipId, '10:00')).id;
  ids.cancelled = (await slotAt(w, samer.membershipId, '11:00')).id;
  ids.q = (await queueBooking(w, samer.membershipId)).id;
  ids.tomorrow = (await slotAt(w, samer.membershipId, '09:00', NEXT_DAY)).id;
  ids.away = (
    await booked(w.world.app, w.owner, {
      patientId: await chartId(w.world, w.clinic),
      branchId: other,
      doctorId: lina.membershipId,
      typeId: w.typeId,
      start: at(DAY, '09:00'),
    })
  ).id;
  const before = await detail(w.world.app, w.owner, ids.cancelled);
  ok(
    await cancel(w.world.app, w.owner, ids.cancelled, {
      reason: 'other',
      expectedUpdatedAt: before.updatedAt,
    }),
  );
  await moveTo(w, '09:10');
  await arrived(w, ids.a);
  moved(await noShowOf(w.world.app, w.desk.cookie, ids.b, command(w.clock)));
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('GET /offline/snapshot', () => {
  it('holds the branch’s today: cards as the board, appointments of every status, charts', async () => {
    const snap = await snapshot(w);
    const board = await today(w);
    expect(snap.timeZone).toBe(ZONE);
    expect(snap.date).toBe(DAY);
    expect(snap.now).toBe(w.clock.now().toISOString());
    // The board shows one shift a doctor; the device gets both (an outage may last into the next).
    expect(snap.cards).toEqual(expect.arrayContaining(board.cards));
    const mine = snap.cards.filter((c) => c.doctor.memberId === samer.membershipId);
    expect(mine.map((c) => c.occurrence.start)).toEqual([at(DAY, '09:00'), at(DAY, '17:00')]);
    expect(mine[1]?.notArrived.map((e) => e.appointmentId)).toEqual([ids.q]);
    const byId = new Map(snap.appointments.map((x) => [x.id, x]));
    expect([...byId.keys()].sort()).toEqual([ids.a, ids.b, ids.c, ids.q, ids.cancelled].sort());
    expect(byId.get(ids.a)).toMatchObject({ status: 'waiting', memberId: samer.membershipId });
    expect(byId.get(ids.a)?.ticketNumber).toEqual(expect.any(Number));
    expect(byId.get(ids.b)?.status).toBe('no_show');
    expect(byId.get(ids.cancelled)).toMatchObject({ status: 'cancelled', queueId: null });
    expect(byId.get(ids.q)?.queueId).toEqual(expect.any(String));
    const chart = snap.patients.find((p) => p.id === patients.a);
    expect(chart?.noShowCount).toBe(0);
    expect(chart?.fileNumber).toBeGreaterThan(0);
    expect(chart?.contactPhone).toMatch(/^\+\d+$/);
    const noShow = snap.patients.find((p) => p.id === byId.get(ids.b)?.patientId);
    expect(noShow?.noShowCount).toBe(1);
    expect(snap.patients).toHaveLength(new Set(snap.appointments.map((x) => x.patientId)).size);
  });

  it('holds doctors, rooms, types, settings and each occurrence’s next ticket number', async () => {
    const snap = await snapshot(w);
    expect(snap.doctors.map((d) => d.memberId)).toContain(samer.membershipId);
    expect(snap.types.map((t) => t.id)).toContain(w.typeId);
    expect(snap.settings.branch).toEqual({ ticketWidth: '80', ticketLabel: 'doctor_and_room' });
    expect(snap.settings.doctors.find((d) => d.memberId === samer.membershipId)).toMatchObject({
      walkInRule: 'every_n',
      n: 2,
    });
    const mine = snap.counters.filter((c) => c.memberId === samer.membershipId);
    // Slots 09:00–13:00 and a queue 17:00–21:00: two occurrences today.
    expect(mine).toHaveLength(2);
    const slotQueue = snap.appointments.find((x) => x.id === ids.a)?.queueId;
    const taken = snap.appointments.find((x) => x.id === ids.a)?.ticketNumber ?? 0;
    expect(mine.find((c) => c.queueId === slotQueue)?.nextTicketNumber).toBe(taken + 1);
    const queue = snap.appointments.find((x) => x.id === ids.q);
    expect(mine.find((c) => c.queueId === queue?.queueId)?.nextTicketNumber).toBe(
      (queue?.ticketNumber ?? 0) + 1,
    );
  });

  it('names the device bound to the session', async () => {
    expect((await snapshot(w, bare.cookie)).deviceId).toBeNull();
    const device = await registered(w.world.app, bare.cookie, 'استقبال-8');
    expect((await snapshot(w, bare.cookie)).deviceId).toBe(device.deviceId);
  });

  it('holds nothing of tomorrow or another branch', async () => {
    const snap = await snapshot(w);
    const all = JSON.stringify(snap);
    expect(all).not.toContain(ids.tomorrow);
    expect(all).not.toContain(ids.away);
    expect(snap.appointments.every((x) => x.memberId === samer.membershipId)).toBe(true);
  });

  it('is for queue.offline only: a doctor and the accountant 403', async () => {
    for (const role of ['doctor', 'accountant'] as const) {
      const res = await snapshotOf(w, roles.get(role)?.cookie ?? '');
      expect(res.statusCode, role).toBe(403);
      expect(errorOf(res).code).toBe('forbidden');
    }
    expect((await snapshotOf(w, roles.get('assistant')?.cookie ?? '')).statusCode).toBe(200);
    expect((await snapshotOf(w, w.owner)).statusCode).toBe(200);
  });

  it('answers 403 branch_not_held for a role held in another branch only', async () => {
    const res = await snapshotOf(w, elsewhere);
    expect(res.statusCode).toBe(403);
    expect(errorOf(res).code).toBe('branch_not_held');
    // Its own branch: its doctor's booking only.
    const own = await snapshotOf(w, elsewhere, other);
    expect(own.statusCode).toBe(200);
    expect(JSON.stringify(own.json())).toContain(ids.away);
    expect(JSON.stringify(own.json())).not.toContain(ids.a);
  });

  it('answers 404 for another clinic’s branch', async () => {
    const clinic = await w.world.clinic();
    const res = await snapshotOf(w, clinic.owner.cookie);
    expect(res.statusCode).toBe(404);
    const theirs = await snapshotOf(w, w.desk.cookie, clinic.branchId);
    expect(theirs.statusCode).toBe(404);
  });

  it('writes one audit row per download, ids and counts only', async () => {
    const before = await downloads(w.clinic.clinicId);
    const snap = await snapshot(w);
    const rows = await downloads(w.clinic.clinicId);
    expect(rows).toHaveLength(before.length + 1);
    const row = rows.at(-1);
    expect(row?.targetId).toBe(w.clinic.branchId);
    expect(row?.data).toEqual({
      appointments: snap.appointments.length,
      patients: snap.patients.length,
      deviceId: snap.deviceId,
    });
  });
});

function downloads(tenantId: string) {
  return superuserDb(workerDatabaseName())
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), eq(auditEvent.event, 'queue.offline_snapshot')))
    .orderBy(auditEvent.at);
}
