// A-05-08 review follow-ups (spec A-05 criterion 21): the changes also follow what a write moves
// away from. A booking given to another doctor refreshes the doctor it left; a no-show in another
// branch updates a chart of today's no-show count; a chart merged into another leaves the device.
// Each time snapshot + changes equals a fresh snapshot. Writes made as the superuser are noted at
// commit all the same (the triggers run for every writer).
import { appointment, auditEvent, patient } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detail, ok, reschedule } from '../appointments/lifecycle-support.ts';
import { booked, chartId, workEveryDay } from '../appointments/support.ts';
import { at, DAY, type DayWorld, dayWorld, type Member, moveTo, ZONE } from '../queue/support.ts';
import { patch } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import { apply, changesSince, plain, snapshot, storeOf } from './support.ts';

let w: DayWorld;
let samer: Member;
let nour: Member;
let lina: Member;
let other = '';

const bookAt = async (doctorId: string, time: string, patientId: string, branchId: string) =>
  (
    await booked(w.world.app, w.owner, {
      patientId,
      branchId,
      doctorId,
      typeId: w.typeId,
      start: at(DAY, time),
    })
  ).id;

beforeAll(async () => {
  w = await dayWorld(2026_12_83);
  samer = await w.doctor();
  nour = await w.doctor();
  other = await addBranch(w.clinic.clinicId, 'فرع السبيل');
  const zone = await patch(w.world.app, `/branches/${other}`, { timeZone: ZONE }, w.owner);
  if (zone.statusCode !== 200) throw new Error(`zone: ${zone.body}`);
  lina = await w.member('doctor');
  await workEveryDay(w.world, w.owner, lina.membershipId, other, { stepMinutes: 10 });
  await moveTo(w, '08:00');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const db = () => superuserDb(workerDatabaseName());

describe('GET /offline/changes follows what a write leaves', () => {
  it('refreshes the doctor a booking was given away from', async () => {
    const id = await bookAt(
      samer.membershipId,
      '11:00',
      await chartId(w.world, w.clinic),
      w.clinic.branchId,
    );
    const first = await snapshot(w);
    const d = await detail(w.world.app, w.owner, id);
    ok(
      await reschedule(w.world.app, w.owner, id, {
        doctorId: nour.membershipId,
        typeId: w.typeId,
        start: at(DAY, '11:30'),
        expectedUpdatedAt: d.updatedAt,
      }),
    );
    const { changes } = await changesSince(w, first.cursor);
    expect(changes.map((c) => `${c.entity}:${c.id}`)).toContain(`doctor:${samer.membershipId}`);
    expect(plain(apply(storeOf(first), changes))).toEqual(plain(storeOf(await snapshot(w))));
  });

  it('updates a chart’s no-show count from a no-show in another branch', async () => {
    const chart = await chartId(w.world, w.clinic);
    await bookAt(samer.membershipId, '12:00', chart, w.clinic.branchId);
    const away = await bookAt(lina.membershipId, '12:00', chart, other);
    const first = await snapshot(w);
    await db().update(appointment).set({ status: 'no_show' }).where(eq(appointment.id, away));
    const { changes } = await changesSince(w, first.cursor);
    const row = changes.find((c) => c.entity === 'patient' && c.id === chart);
    expect(row?.data && 'noShowCount' in row.data ? row.data.noShowCount : -1).toBe(1);
    expect(JSON.stringify(changes)).not.toContain(away);
    expect(plain(apply(storeOf(first), changes))).toEqual(plain(storeOf(await snapshot(w))));
  });

  it('drops a chart merged into another', async () => {
    const merged = await chartId(w.world, w.clinic);
    const kept = await chartId(w.world, w.clinic);
    const id = await bookAt(samer.membershipId, '10:30', merged, w.clinic.branchId);
    const first = await snapshot(w);
    expect(first.patients.map((p) => p.id)).toContain(merged);
    await db().transaction(async (tx) => {
      await tx.update(appointment).set({ patientId: kept }).where(eq(appointment.id, id));
      await tx
        .update(patient)
        .set({ state: 'merged', mergedIntoId: kept })
        .where(eq(patient.id, merged));
    });
    const { changes } = await changesSince(w, first.cursor);
    expect(changes).toContainEqual({ entity: 'patient', id: merged, op: 'delete', data: null });
    expect(plain(apply(storeOf(first), changes))).toEqual(plain(storeOf(await snapshot(w))));
  });

  it('audits a changes answer that brings charts (counts only)', async () => {
    const first = await snapshot(w);
    const chart = await chartId(w.world, w.clinic);
    await bookAt(samer.membershipId, '11:20', chart, w.clinic.branchId);
    const before = await audited();
    const { changes } = await changesSince(w, first.cursor);
    const charts = changes.filter((c) => c.entity === 'patient' && c.op === 'upsert').length;
    expect(charts).toBeGreaterThan(0);
    const rows = await audited();
    expect(rows).toHaveLength(before.length + 1);
    expect(rows.at(-1)?.targetId).toBe(w.clinic.branchId);
    expect(rows.at(-1)?.data).toEqual({ patients: charts, deviceId: first.deviceId });
  });
});

function audited() {
  return db()
    .select()
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.tenantId, w.clinic.clinicId),
        eq(auditEvent.event, 'queue.offline_changes'),
      ),
    )
    .orderBy(auditEvent.at);
}
