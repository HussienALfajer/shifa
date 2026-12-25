// Audit finding PAT-02 (spec A-05 criteria 23, 24): each command's payload is checked on its own. A
// payload its type's schema refuses (a child of one year sent in years, a digit in a name) is that
// command's `rejected` `validation_failed`, stored like the others, and the commands before and
// after it are applied; the envelope itself (the device, the ids, the types, the times) is still
// refused as a whole with 400.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartInput } from '../patients/support.ts';
import {
  cardOf,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { cmd, deviceOf, storedOf, sync, uploadOf } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let device = '';
const ids: string[] = [];
const id = (i: number) => ids[i] ?? '';

beforeAll(async () => {
  w = await dayWorld(2026_12_251);
  doctor = await w.doctor();
  for (const time of ['09:00', '09:10', '09:20']) {
    ids.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  await moveTo(w, '09:00');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const arrive = (i: number) => cmd(w, 'arrive', { appointmentId: id(i) });
const register = (patient: Record<string, unknown>) =>
  cmd(w, 'register_patient', {
    patient: chartInput(w.world.phone(), patient),
    provisionalFileNumber: 9000,
  });

describe('a command whose payload its type refuses', () => {
  it('is rejected alone: the commands before and after it are applied', async () => {
    const infant = register({ birthDate: undefined, age: { value: 1, unit: 'years' } });
    const digit = register({ givenName: 'سامر 2' });
    const commands = [arrive(0), infant, digit, arrive(1)];
    const results = await sync(w, w.desk.cookie, device, commands);
    expect(results.map((r) => r.outcome)).toEqual(['applied', 'rejected', 'rejected', 'applied']);
    expect(results[1]?.rejected?.code).toBe('validation_failed');
    expect(results[2]?.rejected?.code).toBe('validation_failed');
    const waiting = cardOf(await today(w), doctor.membershipId).waiting.map((e) => e.appointmentId);
    expect(waiting).toEqual(expect.arrayContaining([id(0), id(1)]));

    const stored = await storedOf(w.clinic.clinicId);
    expect(stored.find((s) => s.id === infant.commandId)?.outcome).toBe('rejected');
    const [again] = await sync(w, w.desk.cookie, device, [infant]);
    expect(again?.outcome).toBe('rejected');
    expect(again?.rejected?.code).toBe('validation_failed');
  });

  it('is rejected too for another type’s field or no field at all', async () => {
    const results = await sync(w, w.desk.cookie, device, [
      cmd(w, 'no_show', { queueId: randomUUID() }),
      cmd(w, 'pay', {}),
      arrive(2),
    ]);
    expect(results.map((r) => r.rejected?.code ?? r.outcome)).toEqual([
      'validation_failed',
      'validation_failed',
      'applied',
    ]);
  });
});

describe('a broken envelope', () => {
  it('is refused as a whole with 400 validation_failed', async () => {
    const broken = [
      { ...arrive(2), commandId: 'not-an-id' },
      { ...arrive(2), deviceTime: 'yesterday' },
      { ...arrive(2), type: 'open_session' as never },
    ];
    for (const command of broken) {
      const res = await uploadOf(w, w.desk.cookie, device, [command]);
      expect(res.statusCode).toBe(400);
      expect(errorOf(res).code).toBe('validation_failed');
    }
  });
});
