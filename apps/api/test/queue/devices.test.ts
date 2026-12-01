// Spec A-05 criterion 27 (slice A-05-02; contract row «تسجيل هذا الجهاز»): a member with
// `queue.manage` registers this device under a label unique in the clinic (409 `label_taken`) and
// it is bound to the session; binding a device registered before works for its member only (403
// `device_mismatch` for another member's); a queue write naming another device than the session's
// is refused 403 `device_mismatch`; a role without `queue.manage` gets 403; audit rows carry ids.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  arriveOf,
  command,
  type DayWorld,
  dayWorld,
  errorOf,
  moveTo,
  queueAudit,
  registered,
  registerOf,
  slotAt,
} from './support.ts';

let w: DayWorld;

beforeAll(async () => {
  w = await dayWorld(2026_12_44);
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('POST /devices', () => {
  it('registers a device with its label', async () => {
    const res = await registerOf(w.world.app, w.desk.cookie, { label: '  استقبال-1 ' });
    expect(res.statusCode).toBe(201);
    const body = res.json<{ deviceId: string; label: string }>();
    expect(body.label).toBe('استقبال-1');
    expect(body.deviceId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('refuses a label another device of the clinic holds', async () => {
    const res = await registerOf(w.world.app, w.owner, { label: 'استقبال-1' });
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('label_taken');
  });

  it('binds a member’s own device again, never another member’s', async () => {
    const mine = await registered(w.world.app, w.owner, 'جهاز المالك');
    const again = await registerOf(w.world.app, w.owner, {
      label: 'جهاز المالك',
      deviceId: mine.deviceId,
    });
    expect(again.statusCode).toBe(201);
    expect(again.json()).toEqual(mine);

    const theirs = await registerOf(w.world.app, w.desk.cookie, {
      label: 'جهاز المالك',
      deviceId: mine.deviceId,
    });
    expect(theirs.statusCode).toBe(403);
    expect(errorOf(theirs).code).toBe('device_mismatch');
  });

  it('refuses a queue write naming a device other than the session’s', async () => {
    const doctor = await w.doctor();
    const appt = await slotAt(w, doctor.membershipId, '09:00');
    const owners = await registered(w.world.app, w.owner, 'جهاز آخر');
    await moveTo(w, '08:30');
    const res = await arriveOf(w.world.app, w.desk.cookie, appt.id, {
      ...command(w.clock),
      deviceId: owners.deviceId,
    });
    expect(res.statusCode).toBe(403);
    expect(errorOf(res).code).toBe('device_mismatch');
  });

  it('is closed to a role without queue.manage', async () => {
    const accountant = await w.member('accountant');
    const res = await registerOf(w.world.app, accountant.cookie, { label: 'محاسبة' });
    expect(res.statusCode).toBe(403);
  });

  it('audits registration and binding with ids only', async () => {
    const rows = (await queueAudit(w.clinic.clinicId)).filter((r) =>
      r.event.startsWith('queue.device_'),
    );
    expect(rows.map((r) => r.event)).toEqual(
      expect.arrayContaining(['queue.device_registered', 'queue.device_bound']),
    );
    for (const row of rows) expect(JSON.stringify(row.data)).not.toMatch(/[؀-ۿ]/);
  });
});
