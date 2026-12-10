// Spec A-05 criteria 24, 25, 42 (slice A-05-16; contract row "Sync"): a result names what its
// command created, so the device can reprint a walk-in's ticket and open a chart registered
// offline after sync. `created` holds the chart of `register_patient` and the appointment and
// chart of `add_walk_in` when applied or replayed (a replay answers the same ids); every other
// type, a conflict and a rejection answer null.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartInput } from '../patients/support.ts';
import {
  cardOf,
  DAY,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { cmd, deviceOf, one, provisionalToken, sync } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let empty: Member;
let device = '';

beforeAll(async () => {
  w = await dayWorld(2026_12_95);
  doctor = await w.doctor();
  empty = await w.doctor();
  device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  await moveTo(w, '09:00');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const register = (patient: Record<string, unknown>) =>
  cmd(w, 'register_patient', { patient, provisionalFileNumber: 9000 });

const walkIn = (patientRef: string) =>
  cmd(w, 'add_walk_in', {
    branchId: w.clinic.branchId,
    doctorMemberId: doctor.membershipId,
    typeId: w.typeId,
    patientRef,
    provisionalTicketNumber: 1,
    provisionalToken: provisionalToken(DAY),
  });

describe('created', () => {
  it('names the chart a registration made and the walk-in’s appointment and chart', async () => {
    const input = chartInput(w.world.phone());
    const reg = register(input);
    const add = walkIn(reg.commandId);
    const [made, added] = await sync(w, w.desk.cookie, device, [reg, add]);
    expect(made?.outcome).toBe('applied');
    expect(made?.created).toEqual({ patientId: input.id });
    const entry = cardOf(await today(w), doctor.membershipId).waiting.find(
      (e) => e.patient.id === input.id,
    );
    expect(entry).toBeDefined();
    expect(added?.created).toEqual({ appointmentId: entry?.appointmentId, patientId: input.id });
    // A replay answers the same ids.
    const [again, againAdded] = await sync(w, w.desk.cookie, device, [reg, add]);
    expect(again?.outcome).toBe('replayed');
    expect(again?.created).toEqual(made?.created);
    expect(againAdded?.created).toEqual(added?.created);
  });

  it('is null for a conflict, a rejection and a type that creates nothing', async () => {
    const queueId = cardOf(await today(w), empty.membershipId).queueId;
    const next = await one(
      w,
      w.desk.cookie,
      device,
      cmd(w, 'next', { queueId, appointmentId: null, doneAppointmentId: null }),
    );
    expect(next.outcome).toBe('conflict');
    expect(next.created).toBeNull();
    const missing = await one(w, w.desk.cookie, device, walkIn(randomUUID()));
    expect(missing.outcome).toBe('rejected');
    expect(missing.created).toBeNull();
    const slot = await slotAt(w, doctor.membershipId, '09:30');
    const arrived = await one(
      w,
      w.desk.cookie,
      device,
      cmd(w, 'arrive', { appointmentId: slot.id }),
    );
    expect(arrived.outcome).toBe('applied');
    expect(arrived.created).toBeNull();
  });
});
