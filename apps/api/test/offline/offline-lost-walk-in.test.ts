// Slice A-05-13 review B1: a walk-in with a new chart whose online answer was lost is queued on
// the device as `register_patient` (the same chart, by its client id) and `add_walk_in` (the same
// command id, `patientRef` that registration's command). When the first request had landed, the
// registration answers as the chart already made by this member (A-03's replay of the same
// body) and the walk-in as `replayed`: nothing is created twice and nothing is reported failed.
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
  today,
} from '../queue/support.ts';
import { added, walkInBody, walkInOf } from '../queue/walk-in-support.ts';
import { deviceOf, provisionalToken, sync } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let device = '';

beforeAll(async () => {
  w = await dayWorld(2026_12_134);
  doctor = await w.doctor();
  device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  await moveTo(w, '09:00');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('a walk-in with a new chart, landed online but its answer lost', () => {
  it('replays both queued twins: one chart, one walk-in, nothing failed', async () => {
    const patient = chartInput(w.world.phone());
    const body = walkInBody(w, doctor.membershipId, { newPatient: patient });
    // The online write landed; the device never saw the answer.
    added(await walkInOf(w, w.desk.cookie, body));
    const before = cardOf(await today(w), doctor.membershipId).waiting.length;

    const register = randomUUID();
    const results = await sync(w, w.desk.cookie, device, [
      {
        commandId: register,
        type: 'register_patient',
        payload: { patient, provisionalFileNumber: 1 },
        deviceTime: body.deviceTime,
      },
      {
        commandId: body.commandId,
        type: 'add_walk_in',
        payload: {
          branchId: w.clinic.branchId,
          doctorMemberId: doctor.membershipId,
          typeId: w.typeId,
          patientRef: register,
          provisionalTicketNumber: 1,
          provisionalToken: provisionalToken(DAY),
        },
        deviceTime: body.deviceTime,
      },
    ]);
    expect(results.map((r) => r.outcome)).toEqual(['applied', 'replayed']);
    expect(results.every((r) => r.rejected === null && r.conflict === null)).toBe(true);
    const card = cardOf(await today(w), doctor.membershipId);
    expect(card.waiting).toHaveLength(before);
    expect(card.waiting.filter((e) => e.patient.id === patient.id)).toHaveLength(1);
  });
});
