// «تجهيز العيادة» of `GET /home` (spec A-13 criterion 14, OD-329; slice A-13-02): each step missing,
// then done, worked out from the whole clinic's data; for its owner alone, and gone with the last one.
import type { HomeSetup } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openPractitionerLimit, workEveryDay } from '../appointments/support.ts';
import { createService } from '../billing/services-support.ts';
import { testClock } from '../identity/support.ts';
import { createType, listTypes, post } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { homeOf, ok } from './support.ts';

let world: TeamWorld;
let clinic: Clinic;

beforeAll(async () => {
  world = await teamWorld(testClock(), 2029_01_03);
  clinic = await world.clinic();
  await openPractitionerLimit(world, clinic.clinicId);
}, 120_000);
afterAll(async () => {
  await world.app.app.close();
});

const setup = async (cookie = clinic.owner.cookie): Promise<HomeSetup | null> =>
  (await homeOf(world.app, cookie)).setup;
const rate = async (currency: string) =>
  ok(
    await post(
      world.app,
      '/billing/rates',
      { currency, scope: 'clinic', receive: '130' },
      clinic.owner.cookie,
    ),
    201,
  );

describe('the steps', () => {
  it('each is done by what it asks for, and the list goes with the last', async () => {
    for (const type of (await listTypes(world.app, clinic.owner.cookie)).items) {
      const url = `/scheduling/appointment-types/${type.id}/archive`;
      ok(await post(world.app, url, { expectedUpdatedAt: type.updatedAt }, clinic.owner.cookie));
    }
    const none: HomeSetup = {
      doctor: false,
      hours: false,
      appointmentType: false,
      pricedService: false,
      rates: false,
      missingRates: ['SYP', 'TRY'],
    };
    expect(await setup()).toEqual(none);

    const doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    expect(await setup()).toEqual({ ...none, doctor: true });
    // Nobody but an owner is told.
    expect(await setup(doctor.cookie)).toBeNull();

    await workEveryDay(world, clinic.owner.cookie, doctor.membershipId, clinic.branchId);
    expect(await setup()).toEqual({ ...none, doctor: true, hours: true });

    await createType(world.app, clinic.owner.cookie);
    const typed = { ...none, doctor: true, hours: true, appointmentType: true };
    expect(await setup()).toEqual(typed);

    await createService(world.app, clinic.owner.cookie, { price: '0' });
    expect(await setup()).toEqual(typed);
    await createService(world.app, clinic.owner.cookie);
    expect(await setup()).toEqual({ ...typed, pricedService: true });

    await rate('SYP');
    expect(await setup()).toEqual({ ...typed, pricedService: true, missingRates: ['TRY'] });
    await rate('TRY');
    expect(await setup()).toBeNull();
  });
});
