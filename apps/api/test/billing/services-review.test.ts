// A-06-04a review findings: a name that folds to nothing, a deactivation while a linked type is
// archived, a branch listed twice, a branch price past the price cap, and a PUT that moves a type.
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
  const w = await ratesWorld(2026_12_66);
  ({ world, clinic } = w);
  owner = clinic.owner.cookie;
}, 180_000);

afterAll(async () => {
  await world.app.app.close();
});

describe('names', () => {
  it('answers 400 for a name that folds to nothing, on create and on update', async () => {
    const res = await post(world.app, '/billing/services', serviceBody({ name: 'ـــ' }), owner);
    expect(res.statusCode).toBe(400);
    expect(serviceError(res).details?.[0]?.path).toBe('body.name');
    const s = await createService(world.app, owner);
    const upd = await put(
      world.app,
      `/billing/services/${s.id}`,
      { expectVersion: s.version, name: 'ـــ' },
      owner,
    );
    expect(upd.statusCode).toBe(400);
  });
});

describe('deactivation with an archived linked type', () => {
  it('unlinks the archived type, so restoring it brings no inactive service back', async () => {
    const type = await createType(world.app, owner);
    const s = await createService(world.app, owner, { appointmentTypeIds: [type.id] });
    const archived = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/archive`,
      { expectedUpdatedAt: type.updatedAt },
      owner,
    );
    expect(archived.statusCode).toBe(200);
    await updateService(world.app, owner, s, { active: false });
    const restored = await post(
      world.app,
      `/scheduling/appointment-types/${type.id}/restore`,
      { expectedUpdatedAt: archived.json<{ updatedAt: string }>().updatedAt },
      owner,
    );
    expect(restored.statusCode).toBe(200);
    const types = await listTypes(world.app, owner);
    expect(types.items.find((t) => t.id === type.id)?.defaultServiceId).toBeNull();
  });
});

describe('branch prices', () => {
  it('refuses a branch listed twice and a price past the 15-digit cap', async () => {
    const price = { currency: 'SYP', minor: '100' };
    const twice = await post(
      world.app,
      '/billing/services',
      serviceBody({
        branchPrices: [
          { branchId: clinic.branchId, price },
          { branchId: clinic.branchId, price },
        ],
      }),
      owner,
    );
    expect(twice.statusCode).toBe(400);
    expect(serviceReason(twice)).toBe('branch');
    const big = await post(
      world.app,
      '/billing/services',
      serviceBody({
        branchPrices: [
          { branchId: clinic.branchId, price: { currency: 'SYP', minor: '1000000000000000' } },
        ],
      }),
      owner,
    );
    expect(big.statusCode).toBe(400);
    expect(serviceError(big).details?.[0]?.path).toBe('body.branchPrices.0.price.minor');
  });
});

describe('moving a type on update', () => {
  it('lists the move in moved[]', async () => {
    const type = await createType(world.app, owner);
    const a = await createService(world.app, owner, { appointmentTypeIds: [type.id] });
    const b = await createService(world.app, owner);
    const saved = await updateService(world.app, owner, b, { appointmentTypeIds: [type.id] });
    expect(saved.moved).toEqual([{ typeId: type.id, fromServiceId: a.id }]);
  });
});
