// Spec A-05 criteria 5, 29, 44 (slice A-05-03; contract rows «إعدادات الدور»): each doctor of the
// branch with the walk-in rule (every two by default), N and the default room; the branch's ticket
// width and label through the settings cascade at branch scope. N outside 1–10 answers 400; a save
// decided on an older `updatedAt` 409 `stale`; a room archived or of another branch 404; a rule
// saved while the doctor's shift is live applies from their next occurrence (`pending`,
// `appliesFrom`; G16) while the room applies at once (G17), and the live occurrence keeps the
// rule it started with; the owner saves, a support session reads; audit rows hold ids and keys.
import {
  QueueBranchSettingsResult,
  QueueDoctorSettingResult,
  QueueSettings,
} from '@shifa/contracts';
import { room, settingValue } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supportTabOn } from '../patients/reads-support.ts';
import { createRoom } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import { occurrenceRow, saveBranch, saveDoctor, settingsOf } from './order-support.ts';
import {
  arrived,
  at,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moveTo,
  queueAudit,
  slotAt,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let rooms: { a: string; b: string; archived: string; elsewhere: string };

beforeAll(async () => {
  w = await dayWorld(2026_12_52);
  doctor = await w.doctor();
  const branchId = w.clinic.branchId;
  const other = await addBranch(w.clinic.clinicId, 'فرع السبيل');
  const make = async (b: string, name: string) =>
    (await createRoom(w.world.app, w.owner, { branchId: b, name })).id;
  rooms = {
    a: await make(branchId, 'غرفة 1'),
    b: await make(branchId, 'غرفة 2'),
    archived: await make(branchId, 'غرفة قديمة'),
    elsewhere: await make(other, 'غرفة الفرع الآخر'),
  };
  await superuserDb(workerDatabaseName())
    .update(room)
    .set({ archivedAt: new Date() })
    .where(eq(room.id, rooms.archived));
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

async function settings(cookie = w.owner) {
  const res = await settingsOf(w.world.app, cookie, w.clinic.branchId);
  if (res.statusCode !== 200) throw new Error(`settings: ${String(res.statusCode)} ${res.body}`);
  return QueueSettings.parse(res.json());
}

const rule = (extra: Record<string, unknown>) => ({
  walkInRule: 'every_n',
  n: 2,
  defaultRoomId: null,
  expectedUpdatedAt: null,
  ...extra,
});

describe('GET /queue/settings', () => {
  it('lists each doctor with the defaults, the active rooms and the branch’s tickets', async () => {
    const body = await settings();
    const row = body.doctors.find((d) => d.memberId === doctor.membershipId);
    expect(row).toMatchObject({
      walkInRule: 'every_n',
      n: 2,
      defaultRoomId: null,
      pending: null,
      modesSummary: { modes: ['slot', 'queue'], weekdays: [0, 1, 2, 3, 4, 5, 6] },
    });
    expect(body.rooms.map((r) => r.id).sort()).toEqual([rooms.a, rooms.b].sort());
    expect(body.branch).toEqual({ ticketWidth: '80', ticketLabel: 'doctor_and_room' });
    expect(body.updatedAt).toBeNull();
  });

  it('lets a support session read but not save', async () => {
    const support = await supportTabOn(w.world, w.clinic);
    expect((await settings(support.tab)).doctors.length).toBeGreaterThan(0);
    const res = await saveBranch(w.world.app, support.tab, w.clinic.branchId, {
      ticketWidth: '58',
      ticketLabel: 'room',
      expectedUpdatedAt: null,
    });
    expect(res.statusCode).toBe(403);
  });

  it('answers 403 to the receptionist and 404 for another clinic’s branch', async () => {
    const res = await settingsOf(w.world.app, w.desk.cookie, w.clinic.branchId);
    expect(res.statusCode).toBe(403);
    const other = await w.world.clinic();
    const foreign = await settingsOf(w.world.app, w.owner, other.branchId);
    expect(foreign.statusCode).toBe(404);
  });
});

describe('PATCH /queue/settings/doctors/:memberId', () => {
  it('refuses N outside 1–10', async () => {
    for (const n of [0, 11]) {
      const res = await saveDoctor(
        w.world.app,
        w.owner,
        w.clinic.branchId,
        doctor.membershipId,
        rule({ n }),
      );
      expect(res.statusCode).toBe(400);
    }
  });

  it('answers 404 for an archived room, another branch’s room or a member who is not a doctor here', async () => {
    for (const defaultRoomId of [rooms.archived, rooms.elsewhere]) {
      const res = await saveDoctor(
        w.world.app,
        w.owner,
        w.clinic.branchId,
        doctor.membershipId,
        rule({ defaultRoomId }),
      );
      expect(res.statusCode).toBe(404);
    }
    const desk = await saveDoctor(
      w.world.app,
      w.owner,
      w.clinic.branchId,
      w.desk.membershipId,
      rule({}),
    );
    expect(desk.statusCode).toBe(404);
  });

  it('saves the rule and room at once when no shift is live, then 409 stale on an old save', async () => {
    const res = await saveDoctor(
      w.world.app,
      w.owner,
      w.clinic.branchId,
      doctor.membershipId,
      rule({ n: 3, defaultRoomId: rooms.a }),
    );
    expect(res.statusCode, res.body).toBe(200);
    const body = QueueDoctorSettingResult.parse(res.json());
    expect(body.appliesFrom).toBe(w.clock.now().toISOString());
    expect(body.doctor).toMatchObject({
      walkInRule: 'every_n',
      n: 3,
      defaultRoomId: rooms.a,
      pending: null,
    });
    expect((await settings()).updatedAt).toBe(body.updatedAt);
    const again = await saveDoctor(
      w.world.app,
      w.owner,
      w.clinic.branchId,
      doctor.membershipId,
      rule({ n: 4 }),
    );
    expect(again.statusCode).toBe(409);
    expect(errorOf(again).code).toBe('stale');
    const audit = (await queueAudit(w.clinic.clinicId)).filter(
      (r) => r.event === 'queue.settings_changed',
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]?.data).toMatchObject({ memberId: doctor.membershipId, walkInRule: 'every_n' });
  });

  it('during a live shift: the rule waits for the next occurrence, the room applies now', async () => {
    const appt = await slotAt(w, doctor.membershipId, '09:30');
    await moveTo(w, '09:20');
    // The live occurrence's first write freezes the rule in force at its start (every 3).
    const res0 = await arrived(w, appt.id);
    const { updatedAt } = await settings();
    const res = await saveDoctor(
      w.world.app,
      w.owner,
      w.clinic.branchId,
      doctor.membershipId,
      rule({ walkInRule: 'arrival', n: 5, defaultRoomId: rooms.b, expectedUpdatedAt: updatedAt }),
    );
    expect(res.statusCode, res.body).toBe(200);
    const body = QueueDoctorSettingResult.parse(res.json());
    expect(body.appliesFrom).toBe(at(DAY, '17:00'));
    expect(body.doctor).toMatchObject({
      walkInRule: 'every_n',
      n: 3,
      defaultRoomId: rooms.b,
      pending: { walkInRule: 'arrival', n: 5, appliesFrom: at(DAY, '17:00') },
    });
    const live = await occurrenceRow(res0.card.queueId);
    expect(live).toMatchObject({ walkInRule: 'every_n', walkInN: 3 });
  });
});

describe('PATCH /queue/settings/branch/:branchId', () => {
  it('saves the ticket width and label at branch scope, then 409 stale on an old save', async () => {
    const { updatedAt } = await settings();
    const res = await saveBranch(w.world.app, w.owner, w.clinic.branchId, {
      ticketWidth: '58',
      ticketLabel: 'room',
      expectedUpdatedAt: updatedAt,
    });
    expect(res.statusCode, res.body).toBe(200);
    const body = QueueBranchSettingsResult.parse(res.json());
    expect(body.branch).toEqual({ ticketWidth: '58', ticketLabel: 'room' });
    expect((await settings()).branch).toEqual({ ticketWidth: '58', ticketLabel: 'room' });
    const stored = await superuserDb(workerDatabaseName())
      .select()
      .from(settingValue)
      .where(
        and(
          eq(settingValue.tenantId, w.clinic.clinicId),
          eq(settingValue.scope, 'branch'),
          eq(settingValue.scopeId, w.clinic.branchId),
        ),
      );
    expect(Object.fromEntries(stored.map((r) => [r.key, r.value]))).toEqual({
      'queue.ticket_width': '58',
      'queue.ticket_label': 'room',
    });
    const old = await saveBranch(w.world.app, w.owner, w.clinic.branchId, {
      ticketWidth: '80',
      ticketLabel: 'room',
      expectedUpdatedAt: updatedAt,
    });
    expect(old.statusCode).toBe(409);
    expect(errorOf(old).code).toBe('stale');
  });

  it('answers 404 for another clinic’s branch', async () => {
    const other = await w.world.clinic();
    const res = await saveBranch(w.world.app, w.owner, other.branchId, {
      ticketWidth: '58',
      ticketLabel: 'room',
      expectedUpdatedAt: null,
    });
    expect(res.statusCode).toBe(404);
  });
});
