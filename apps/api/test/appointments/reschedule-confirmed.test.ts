// OD-162 (owner, 2026-12-01; slice A-04-07 part 1; spec A-04 criterion 15): a reschedule of a
// confirmed appointment returns it to `booked`, because the patient confirmed the old time, not
// the new one. The history keeps the old confirmation with its channel; the row's channel is
// cleared with the status (the code clears it: the A-04-05 CHECK alone would allow a booked row
// to keep one, so the column is read here); reception may confirm the new time.
import { AppointmentDetail } from '@shifa/contracts';
import { appointment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { confirm, lifecycleAudit, ok, reschedule } from './lifecycle-support.ts';
import {
  ahead,
  at,
  booked,
  chartId,
  openPractitionerLimit,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let plain: string;
let day: string;
let later: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_21);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openPractitionerLimit(world, clinic.clinicId);
  plain = await typeId(world, owner);
  day = ahead(clock);
  later = ahead(clock, 3);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor(): Promise<string> {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId, {});
  return d.membershipId;
}

describe('reschedule of a confirmed appointment (OD-162)', () => {
  it('returns it to booked, keeps the old confirmation in the history and may be confirmed again', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, {
      patientId: await chartId(world, clinic),
      branchId: clinic.branchId,
      doctorId,
      typeId: plain,
      start: at(day, '09:00'),
    });
    const confirmed = ok(
      await confirm(world.app, owner, card.id, {
        channel: 'whatsapp',
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect(confirmed.status).toBe('confirmed');

    const moved = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        start: at(later, '10:00'),
        expectedUpdatedAt: confirmed.updatedAt,
      }),
    );
    expect(AppointmentDetail.safeParse(moved).success).toBe(true);
    expect(moved.status).toBe('booked');
    // The row keeps no channel for a time the patient never confirmed (security review N1).
    const [row] = await superuserDb(workerDatabaseName())
      .select({ channel: appointment.confirmedChannel })
      .from(appointment)
      .where(eq(appointment.id, card.id));
    expect(row?.channel).toBeNull();
    // A-05-02: «حضر» and «لم يحضر» are closed on an appointment of another day.
    expect(moved.allowed).toEqual({
      confirm: true,
      reschedule: true,
      cancel: true,
      arrive: false,
      noShow: false,
    });
    expect(moved.history.map((h) => [h.action, h.channel])).toEqual([
      ['rescheduled', null],
      ['confirmed', 'whatsapp'],
      ['created', null],
    ]);
    const audit = await lifecycleAudit(clinic.clinicId, card.id);
    expect(audit.at(-1)).toMatchObject({
      event: 'appointment.rescheduled',
      data: expect.objectContaining({ fromStatus: 'confirmed' }) as unknown,
    });

    const again = ok(
      await confirm(world.app, owner, card.id, {
        channel: 'phone',
        expectedUpdatedAt: moved.updatedAt,
      }),
    );
    expect(again.status).toBe('confirmed');
    expect(again.history[0]).toMatchObject({ action: 'confirmed', channel: 'phone' });
  });

  it('leaves a booked appointment booked, with no status in the audit data', async () => {
    const doctorId = await newDoctor();
    const card = await booked(world.app, owner, {
      patientId: await chartId(world, clinic),
      branchId: clinic.branchId,
      doctorId,
      typeId: plain,
      start: at(day, '11:00'),
    });
    const moved = ok(
      await reschedule(world.app, owner, card.id, {
        doctorId,
        typeId: plain,
        start: at(later, '11:00'),
        expectedUpdatedAt: card.updatedAt,
      }),
    );
    expect(moved.status).toBe('booked');
    const audit = await lifecycleAudit(clinic.clinicId, card.id);
    expect(audit.at(-1)?.data).not.toHaveProperty('fromStatus');
  });
});
