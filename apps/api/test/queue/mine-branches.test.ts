// «دوري» of a doctor who works in two branches on one day, in «كل الفروع» (A-13 audit): the branch where
// they work now is shown, whichever branch's morning is over; before the day begins, the shift to come.

import { session } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EVERY_DAY } from '../appointments/support.ts';
import { setWeek, slot } from '../scheduling/schedule-support.ts';
import { patch } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import { mine, mineOf } from './call-support.ts';
import { at, DAY, type DayWorld, dayWorld, type Member, moveTo, ZONE } from './support.ts';

let w: DayWorld;
/** The two doctors: the morning in one branch and the evening in the other, each the other way round. */
let doctors: Member[];

beforeAll(async () => {
  w = await dayWorld(2026_12_27);
  const second = await addBranch(w.clinic.clinicId);
  const zone = await patch(w.world.app, `/branches/${second}`, { timeZone: ZONE }, w.owner);
  if (zone.statusCode !== 200) throw new Error(zone.body);
  doctors = [await w.member('doctor'), await w.member('doctor')];
  for (const [i, m] of doctors.entries()) {
    const branches = i === 0 ? [w.clinic.branchId, second] : [second, w.clinic.branchId];
    for (const [branchId, from, to] of [
      [branches[0] ?? '', '09:00', '12:00'],
      [branches[1] ?? '', '17:00', '20:00'],
    ] as const) {
      await setWeek(w.world.app, w.owner, m.membershipId, {
        branchId,
        stepMinutes: 10,
        overbookLimit: 2,
        shifts: EVERY_DAY.map((d) => slot(d, from, to)),
      });
    }
    await superuserDb(workerDatabaseName())
      .update(session)
      .set({ activeBranchId: null })
      .where(eq(session.userId, m.userId));
  }
}, 120_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const starts = async () =>
  Promise.all(
    doctors.map(async (m) => mine(await mineOf(w, m.cookie)).card?.occurrence.start ?? null),
  );

describe('«دوري» over two branches', () => {
  it('shows the first shift of the day before it begins', async () => {
    await moveTo(w, '07:30');
    expect(await starts()).toEqual([at(DAY, '09:00'), at(DAY, '09:00')]);
  });

  it('shows the morning at work in the morning', async () => {
    await moveTo(w, '10:00');
    expect(await starts()).toEqual([at(DAY, '09:00'), at(DAY, '09:00')]);
  });

  it('shows the evening’s once the other branch’s morning is over', async () => {
    await moveTo(w, '17:30');
    expect(await starts()).toEqual([at(DAY, '17:00'), at(DAY, '17:00')]);
  });
});
