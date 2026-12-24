// Spec A-05 criteria 17, 19, 37, 45 (slice A-05-06; contract rows «شاشة الانتظار» Numbers, Live
// and polling, the screens strip): the screen's read gives, per doctor or room it shows, the
// number in the room, the next three, the waiting count and the delay; the last five calls; the
// next shift while none is live. Numbers and room labels only: never a patient's name, phone,
// file number or id, nor an appointment id (leak test). The doctor's name shows only when the
// branch's label is `doctor_and_room`. Each read records the TV as seen (`online` with a socket,
// `polling` without, `offline` after 90 s), shown with the last call in «الشاشات» and on the
// board's strip. Changes reach the screen's channel: `screen` on every queue change, `call` on
// every call, `test` on «اختبار»; the staff channel hears `screens` when screens change.
import { patient } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { outboxOf, staffChannel } from '../realtime/support.ts';
import { createRoom, get } from '../scheduling/support.ts';
import { called, delayOf, nextOf } from './call-support.ts';
import { saveBranch, saveDoctor, settingsOf } from './order-support.ts';
import {
  pairedScreen,
  screenChannel,
  screenSignals,
  screenState,
  screens,
  stateOf,
  testOf,
} from './screen-support.ts';
import {
  arrived,
  at,
  cardOf,
  DAY,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let samer: Member;
let roomA = '';
let byDoctor = { id: '', token: '' };
let byRoom = { id: '', token: '' };
const booked: string[] = [];

beforeAll(async () => {
  w = await dayWorld(2026_12_06_03);
  doctor = await w.doctor();
  samer = await w.doctor();
  roomA = (await createRoom(w.world.app, w.owner, { branchId: w.clinic.branchId, name: 'غرفة 1' }))
    .id;
  const room = await saveDoctor(w.world.app, w.owner, w.clinic.branchId, doctor.membershipId, {
    walkInRule: 'every_n',
    n: 2,
    defaultRoomId: roomA,
    expectedUpdatedAt: null,
  });
  if (room.statusCode !== 200) throw new Error(`room: ${room.body}`);
  for (const time of ['09:00', '09:10', '09:20', '09:30', '09:40', '09:50', '10:00', '10:10']) {
    booked.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  const a = await pairedScreen(w, 'شاشة الأطباء', {
    showBy: 'doctor',
    memberIds: [doctor.membershipId, samer.membershipId],
  });
  byDoctor = { id: a.screen.id, token: a.token };
  const b = await pairedScreen(w, 'شاشة الغرف', { showBy: 'room', roomIds: [roomA] });
  byRoom = { id: b.screen.id, token: b.token };
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('before the shift', () => {
  it('shows each doctor’s column before its start, and the next shift', async () => {
    const state = await screenState(w.world.app, byDoctor.token);
    expect(state.columns).toHaveLength(2);
    expect(state.columns.map((c) => c.state)).toEqual(['before', 'before']);
    expect(state.columns[0]?.startsAt).toBe(at(DAY, '09:00'));
    expect(state.nextShift?.startsAt).toBe(at(DAY, '09:00'));
    expect(state.lastCalls).toEqual([]);
    expect(state.clinicName.length).toBeGreaterThan(0);
    expect(state.branchName.length).toBeGreaterThan(0);
  });
});

describe('the day', () => {
  beforeAll(async () => {
    await moveTo(w, '08:50');
    for (const id of booked) await arrived(w, id);
    const queueId = cardOf(await today(w), doctor.membershipId).queueId;
    // Six calls: the screen keeps the newest five, and every call of the last minute (A-10-03).
    for (let i = 0; i < 6; i += 1) called(await nextOf(w, w.desk.cookie, queueId));
    const delay = await delayOf(w, w.desk.cookie, queueId, { minutes: 15, reason: 'late_start' });
    if (delay.statusCode !== 200) throw new Error(`delay: ${delay.body}`);
  }, 180_000);

  it('gives the number in the room, the next three, the waiting count and the delay', async () => {
    const card = cardOf(await today(w), doctor.membershipId);
    const state = await screenState(w.world.app, byDoctor.token);
    const [column] = state.columns;
    expect(column).toMatchObject({
      nowNumber: card.inRoom?.ticketNumber,
      next: card.waiting.slice(0, 3).map((e) => e.ticketNumber),
      waitingCount: card.counts.waiting,
      delayMinutes: 15,
    });
    expect(column?.next).toHaveLength(2);
    expect(state.lastCalls).toHaveLength(6);
    expect(state.lastCalls[0]?.ticketNumber).toBe(card.inRoom?.ticketNumber);
    expect(state.lastCalls[0]?.label).toBe('غرفة 1');
    expect(state.nextShift).toBeNull();
  });

  it('labels a doctor column with the doctor, and names the doctor only by the branch’s label', async () => {
    const saved = await settingsOf(w.world.app, w.owner, w.clinic.branchId);
    const roomOnly = await saveBranch(w.world.app, w.owner, w.clinic.branchId, {
      ticketWidth: '80',
      ticketLabel: 'room',
      expectedUpdatedAt: saved.json<{ updatedAt: string | null }>().updatedAt,
    });
    expect(roomOnly.statusCode).toBe(200);
    const plain = await screenState(w.world.app, byRoom.token);
    expect(plain.columns[0]).toMatchObject({ label: 'غرفة 1', doctorName: null });
    const settings = roomOnly.json<{ updatedAt: string }>();
    expect(
      (
        await saveBranch(w.world.app, w.owner, w.clinic.branchId, {
          ticketWidth: '80',
          ticketLabel: 'doctor_and_room',
          expectedUpdatedAt: settings.updatedAt,
        })
      ).statusCode,
    ).toBe(200);
    const named = await screenState(w.world.app, byRoom.token);
    const card = cardOf(await today(w), doctor.membershipId);
    expect(named.columns[0]).toMatchObject({ label: 'غرفة 1', doctorName: card.doctor.name });
    expect(named.columns[0]?.nowNumber).toBe(card.inRoom?.ticketNumber);
    const byDoctors = await screenState(w.world.app, byDoctor.token);
    expect(byDoctors.columns[0]?.label).toBe(card.doctor.name);
  });

  it('holds no patient name, phone, file number or id, nor an appointment id (leak test)', async () => {
    const board = await today(w);
    const card = cardOf(board, doctor.membershipId);
    const entries = [card.inRoom, ...card.waiting, ...card.exits].flatMap((e) => (e ? [e] : []));
    const rows = await superuserDb(workerDatabaseName())
      .select()
      .from(patient)
      .where(eq(patient.tenantId, w.clinic.clinicId));
    for (const token of [byDoctor.token, byRoom.token]) {
      const res = await stateOf(w.world.app, token);
      const text = res.body;
      for (const key of ['displayName', 'fileNumber', 'patient', 'appointmentId', 'phone']) {
        expect(text).not.toContain(`"${key}"`);
      }
      for (const id of booked) expect(text).not.toContain(id);
      for (const e of entries) {
        expect(text).not.toContain(e.patient.displayName);
        expect(text).not.toContain(e.patient.id);
      }
      for (const row of rows) {
        expect(text).not.toContain(row.contactPhone);
        expect(text).not.toContain(row.contactPhone.slice(-7));
      }
    }
  });
});

describe('status', () => {
  it('is online after a read with a socket, polling without, offline after 90 s', async () => {
    await screenState(w.world.app, byDoctor.token, '?live=true');
    await screenState(w.world.app, byRoom.token);
    const list = await screens(w);
    const status = (id: string) => list.find((s) => s.id === id)?.status;
    expect(status(byDoctor.id)).toBe('online');
    expect(status(byRoom.id)).toBe('polling');
    const strip = (await today(w)).screens;
    expect(strip.find((s) => s.id === byDoctor.id)).toMatchObject({
      name: 'شاشة الأطباء',
      status: 'online',
      lastSeenAt: w.clock.now().toISOString(),
    });
    expect(strip.find((s) => s.id === byDoctor.id)?.lastCall?.label).toBe('غرفة 1');
    w.clock.advanceBy(91_000);
    const later = await screens(w);
    expect(later.find((s) => s.id === byDoctor.id)?.status).toBe('offline');
  });
});

describe('signals', () => {
  it('sends `screen` and `call` to every screen of the branch, `test` to one, `screens` to staff', async () => {
    const signals = await screenSignals(w.clinic.clinicId);
    for (const id of [byDoctor.id, byRoom.id]) {
      const mine = signals.filter((s) => s.channel === screenChannel(w.clinic.clinicId, id));
      expect(mine.some((s) => s.payload['kind'] === 'screen')).toBe(true);
      expect(mine.filter((s) => s.payload['kind'] === 'call')).toHaveLength(6);
    }
    await screenState(w.world.app, byRoom.token);
    expect((await testOf(w, byRoom.id)).statusCode).toBe(202);
    const after = await screenSignals(w.clinic.clinicId);
    const tests = after.filter((s) => s.payload['kind'] === 'test');
    expect(tests.map((s) => s.channel)).toEqual([screenChannel(w.clinic.clinicId, byRoom.id)]);
    const staff = (await outboxOf(w.clinic.clinicId)).filter(
      (s) => s.channel === staffChannel(w.clinic.clinicId, w.clinic.branchId),
    );
    expect(staff.some((s) => s.payload['kind'] === 'screens')).toBe(true);
  });

  it('never sends a screen of another branch this branch’s signals', async () => {
    const signals = await screenSignals(w.clinic.clinicId);
    const channels = new Set(signals.map((s) => s.channel));
    expect([...channels].sort()).toEqual(
      [
        screenChannel(w.clinic.clinicId, byDoctor.id),
        screenChannel(w.clinic.clinicId, byRoom.id),
      ].sort(),
    );
  });
});

describe('access', () => {
  it('needs no session: the device token alone reads, a cookie alone does not', async () => {
    const res = await get(w.world.app, '/screen/state', w.owner);
    expect(res.statusCode).toBe(401);
  });
});
