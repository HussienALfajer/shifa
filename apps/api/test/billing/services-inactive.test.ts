// OD-211 (slice A-06-10; backlog A-06-04a N6; contract row «الأسعار والخدمات» New service): an
// inactive service never starts an appointment type, so `POST` and `PUT /billing/services` refuse
// `active: false` with appointment types: 400 `validation_failed` `reason: inactive_with_types`
// on `body.appointmentTypeIds`. A deactivation without the field still clears the links.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createType, listTypes, post, put } from '../scheduling/support.ts';
import type { Clinic, TeamWorld } from '../team/support.ts';
import { ratesWorld } from './rates-support.ts';
import {
  createService,
  serviceBody,
  serviceError,
  serviceReason,
  updateService,
} from './services-support.ts';

let world: TeamWorld;
let clinic: Clinic;
let owner: string;

beforeAll(async () => {
  const w = await ratesWorld(2026_12_67);
  ({ world, clinic } = w);
  owner = clinic.owner.cookie;
}, 180_000);

afterAll(async () => {
  await world.app.app.close();
});

describe('inactive_with_types (OD-211)', () => {
  it('refuses a new inactive service with types, and takes one with an empty list', async () => {
    const type = await createType(world.app, owner);
    const res = await post(
      world.app,
      '/billing/services',
      serviceBody({ active: false, appointmentTypeIds: [type.id] }),
      owner,
    );
    expect(res.statusCode).toBe(400);
    expect(serviceError(res)).toMatchObject({ code: 'validation_failed' });
    expect(serviceError(res).details?.[0]).toMatchObject({
      path: 'body.appointmentTypeIds',
      reason: 'inactive_with_types',
    });
    const empty = await createService(world.app, owner, { active: false, appointmentTypeIds: [] });
    expect(empty).toMatchObject({ active: false, appointmentTypeIds: [] });
  });

  it('refuses a deactivation that sends types, and one on an inactive service', async () => {
    const type = await createType(world.app, owner);
    const s = await createService(world.app, owner, { appointmentTypeIds: [type.id] });
    const res = await put(
      world.app,
      `/billing/services/${s.id}`,
      { expectVersion: s.version, active: false, appointmentTypeIds: [type.id] },
      owner,
    );
    expect(res.statusCode).toBe(400);
    expect(serviceReason(res)).toBe('inactive_with_types');
    // Nothing changed: the type still starts with the service.
    const types = await listTypes(world.app, owner);
    expect(types.items.find((t) => t.id === type.id)).toMatchObject({ defaultServiceId: s.id });

    const off = await updateService(world.app, owner, s, { active: false });
    expect(off.appointmentTypeIds).toEqual([]);
    const later = await put(
      world.app,
      `/billing/services/${s.id}`,
      { expectVersion: off.version, appointmentTypeIds: [type.id] },
      owner,
    );
    expect(later.statusCode).toBe(400);
    expect(serviceReason(later)).toBe('inactive_with_types');
    // An empty list on an inactive service is no change.
    const same = await updateService(world.app, owner, off, { appointmentTypeIds: [] });
    expect(same.version).toBe(off.version);
    // Reactivating with types links them again.
    const on = await updateService(world.app, owner, off, {
      active: true,
      appointmentTypeIds: [type.id],
    });
    expect(on.appointmentTypeIds).toEqual([type.id]);
    expect(clinic.branchId).toBeTruthy();
  });
});
