// A-05-03 (OD-174): a walk-in holds no calendar time, so the two A-04 double-booking constraints
// leave walk-ins out, and keep refusing two overlapping slot bookings of one doctor or one room
// (the bookings themselves are proven in apps/api test/queue/walk-ins.test.ts).
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { ownerDb, workerDatabaseName } from '../test-harness/index.ts';

describe('the double-booking constraints', () => {
  it('leave walk-ins out and keep slot bookings in', async () => {
    const { rows } = await ownerDb(workerDatabaseName()).execute<{
      name: string;
      def: string;
      validated: boolean;
    }>(sql`select conname as name, pg_get_constraintdef(oid) as def, convalidated as validated
             from pg_constraint
            where conname in ('appointment_doctor_excl', 'appointment_room_excl')
            order by conname`);
    expect(rows.map((r) => r.name)).toEqual(['appointment_doctor_excl', 'appointment_room_excl']);
    for (const row of rows) {
      expect(row.validated).toBe(true);
      expect(row.def).toContain("source <> 'walk_in'");
      expect(row.def).toContain('queue_number IS NULL');
      expect(row.def).toContain('NOT overbooked');
      expect(row.def).toContain('tstzrange(starts_at, buffer_until) WITH &&');
    }
  });
});
