// Spec A-05 criterion 18 (slice A-05-16; contract row "Tier 1"; backlog A-05-12): the reception's
// second window builds its columns from `GET /queue/today`, so the answer names the branch's
// ticket-label setting (`doctor_and_room` or `room`) and the window follows it as the paired
// screens do.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { saveBranch, settingsOf } from './order-support.ts';
import { type DayWorld, dayWorld, moveTo, today } from './support.ts';

let w: DayWorld;

beforeAll(async () => {
  w = await dayWorld(2026_12_96);
  await w.doctor();
  await moveTo(w, '09:00');
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('GET /queue/today ticketLabel', () => {
  it('answers the branch’s label setting, and the new one once changed', async () => {
    expect((await today(w)).ticketLabel).toBe('doctor_and_room');
    const saved = await settingsOf(w.world.app, w.owner, w.clinic.branchId);
    const changed = await saveBranch(w.world.app, w.owner, w.clinic.branchId, {
      ticketWidth: '80',
      ticketLabel: 'room',
      expectedUpdatedAt: saved.json<{ updatedAt: string | null }>().updatedAt,
    });
    expect(changed.statusCode).toBe(200);
    expect((await today(w)).ticketLabel).toBe('room');
  });
});
