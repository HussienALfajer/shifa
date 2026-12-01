// The calendar's benchmark (slice A-04-05 part 3): 20 doctors of one branch × a month of slot
// bookings (8 a day each, about 5,000 rows) on the matrix doctors' 2099 weeks, written as the
// superuser; then the month, a day and a week are read through the routes. The bounds are generous
// (a slow CI machine passes); `SHIFA_BENCH=1` prints the timings for the slice's evidence. Whether
// an index is added is decided from these numbers.
import { randomUUID } from 'node:crypto';
import { appointment, appointmentType, branch } from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bookingDoctorOf } from '../architecture/route-matrix.appointments.ts';
import { testClock } from '../identity/support.ts';
import { type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { dayOf, monthOf, okJson, weekOf } from './calendar-support.ts';
import { chartId, openPractitionerLimit, typeId } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let branchId: string;
let doctors: string[];

/** January 2099 starts on a Thursday; the doctors' weeks run from 2099-01-03. */
const DAYS = Array.from({ length: 28 }, (_, i) => `2099-01-${String(i + 4).padStart(2, '0')}`);

const BENCH = process.env['SHIFA_BENCH'] === '1';

beforeAll(async () => {
  if (!BENCH) return;
  world = await teamWorld(clock, 2026_12_29);
  clinic = await world.clinic();
  await openPractitionerLimit(world, clinic.clinicId);
  const type = await typeId(world, clinic.owner.cookie);
  const charts: string[] = [];
  for (let i = 0; i < 20; i += 1) charts.push(await chartId(world, clinic));
  const actor = fixtureId('calendar bench');
  doctors = [];
  for (let i = 0; i < 20; i += 1) doctors.push((await bookingDoctorOf(clinic.clinicId)).memberId);
  const db = superuserDb(workerDatabaseName());
  const [row] = await db.select({ id: branch.id }).from(branch).where(eq(branch.name, 'فرع الحجز'));
  branchId = row?.id ?? '';
  const [t] = await db.select().from(appointmentType).where(eq(appointmentType.id, type));
  if (!t) throw new Error('type not found');
  const values = [];
  for (const [d, memberId] of doctors.entries()) {
    for (const date of DAYS) {
      for (let k = 0; k < 8; k += 1) {
        // 09:00 Damascus is 06:00 UTC; one booking every 30 minutes.
        const start = new Date(`${date}T06:00:00.000Z`).getTime() + k * 30 * 60_000;
        values.push({
          tenantId: clinic.clinicId,
          id: randomUUID(),
          patientId: charts[(d + k) % charts.length] ?? '',
          memberId,
          branchId,
          typeId: type,
          startsAt: new Date(start),
          endsAt: new Date(start + 20 * 60_000),
          bufferUntil: new Date(start + 25 * 60_000),
          source: 'phone' as const,
          createHash: 'b'.repeat(64),
          createdBy: actor,
          updatedBy: actor,
        });
      }
    }
  }
  for (let i = 0; i < values.length; i += 1000) {
    await db.insert(appointment).values(values.slice(i, i + 1000));
  }
}, 300_000);

afterAll(async () => {
  if (BENCH) await world.app.app.close();
});

async function timed<T>(read: () => Promise<T>): Promise<[T, number]> {
  const begun = performance.now();
  const value = await read();
  return [value, Math.round(performance.now() - begun)];
}

// Opt-in (`SHIFA_BENCH=1`): its 4,480 rows and three heavy reads beside the other files' workers
// slowed A-04-04's 50-way race past its request timeout (review N6).
describe.runIf(BENCH)('calendar reads of 20 doctors × a month', () => {
  it('answers the month, a day and a week within their bounds', async () => {
    const owner = clinic.owner.cookie;
    const [month, monthMs] = await timed(async () =>
      okJson<{ days: { appointmentCount: number }[] }>(
        await monthOf(world.app, owner, { branchId, month: '2099-01' }),
      ),
    );
    expect(month.days.reduce((n, d) => n + d.appointmentCount, 0)).toBe(20 * 28 * 8);
    const [day, dayMs] = await timed(async () =>
      okJson<{ doctors: { appointments: unknown[] }[] }>(
        await dayOf(world.app, owner, { branchId, date: '2099-01-12' }),
      ),
    );
    expect(day.doctors.reduce((n, d) => n + d.appointments.length, 0)).toBe(160);
    const [, weekMs] = await timed(async () =>
      okJson(
        await weekOf(world.app, owner, {
          branchId,
          doctorId: doctors[0] ?? '',
          from: '2099-01-10',
        }),
      ),
    );
    if (process.env['SHIFA_BENCH'] === '1') {
      process.stdout.write(
        `calendar bench: month ${String(monthMs)} ms, day ${String(dayMs)} ms, week ${String(weekMs)} ms\n`,
      );
    }
    expect(monthMs).toBeLessThan(15_000);
    expect(dayMs).toBeLessThan(5_000);
    expect(weekMs).toBeLessThan(5_000);
  }, 120_000);
});
