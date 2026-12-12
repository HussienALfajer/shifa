// Spec A-06 criteria 10, 51, 33 and SCH-05 (slice A-06-04a; contract rows «الأسعار والخدمات» Open
// a service, Edit, The appointment-type link): a change names the version it was decided on (409
// `stale`); a currency change needs a new price and clears the branch prices (gap 50); a service
// is deactivated, never deleted (gap 48), and its types no longer start with it; each type has one
// default service, linked from the service, moving from another with a note (gap 52) and shown
// in A-04's type read; every price change is listed, newest first (improvement 20).
import { ServiceDetail } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { del } from '../entitlements/support.ts';
import { createType, get, listTypes, post, put } from '../scheduling/support.ts';
import type { Clinic, TeamWorld } from '../team/support.ts';
import { tenantAuditRows } from '../team/support.ts';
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
let second: string;
let foreign: Clinic;

beforeAll(async () => {
  const w = await ratesWorld(2026_12_65);
  ({ world, clinic, second, foreign } = w);
  owner = clinic.owner.cookie;
}, 180_000);

afterAll(async () => {
  await world.app.app.close();
});

async function detail(id: string, cookie = owner): Promise<ServiceDetail> {
  const res = await get(world.app, `/billing/services/${id}`, cookie);
  if (res.statusCode !== 200) throw new Error(`detail: ${String(res.statusCode)} ${res.body}`);
  return ServiceDetail.parse(res.json());
}

const syp = (minor: string) => ({ currency: 'SYP', minor });
const usd = (minor: string) => ({ currency: 'USD', minor });

describe('PUT /billing/services/:id', () => {
  it('changes the price and a branch price, each listed in the history newest first', async () => {
    const s = await createService(world.app, owner, { price: '100000' });
    const priced = await updateService(world.app, owner, s, {
      price: '120000',
      branchPrices: [{ branchId: second, price: syp('130000') }],
    });
    expect(priced.version).toBe(1);
    expect(priced.price).toEqual(syp('120000'));
    const moved = await updateService(world.app, owner, priced, {
      branchPrices: [{ branchId: second, price: syp('140000') }],
    });
    const cleared = await updateService(world.app, owner, moved, { branchPrices: [] });
    expect(cleared.branchPrices).toEqual([]);
    const read = await detail(s.id);
    expect(read.draftsAffected).toBe(0);
    expect(read.history.map((h) => [h.kind, h.from, h.to, h.branchId])).toEqual([
      ['branch_price', syp('140000'), null, second],
      ['branch_price', syp('130000'), syp('140000'), second],
      ['branch_price', null, syp('130000'), second],
      ['price', syp('100000'), syp('120000'), null],
      ['created', null, syp('100000'), null],
    ]);
    expect(read.history.every((h) => typeof h.byName === 'string')).toBe(true);
    // A save that changes nothing adds no history.
    const same = await updateService(world.app, owner, cleared, { price: '120000' });
    expect((await detail(s.id)).history).toHaveLength(5);
    expect(same.version).toBe(cleared.version);
  });

  it('needs a new price with a currency change, and then clears the branch prices', async () => {
    const s = await createService(world.app, owner, {
      price: '150000',
      branchPrices: [{ branchId: second, price: syp('160000') }],
    });
    const bare = await put(
      world.app,
      `/billing/services/${s.id}`,
      { expectVersion: s.version, currency: 'USD' },
      owner,
    );
    expect(bare.statusCode).toBe(400);
    expect(serviceReason(bare)).toBe('price_required');
    const wrong = await put(
      world.app,
      `/billing/services/${s.id}`,
      {
        expectVersion: s.version,
        currency: 'USD',
        price: '1000',
        branchPrices: [{ branchId: second, price: syp('1000') }],
      },
      owner,
    );
    expect(serviceReason(wrong)).toBe('branch_price_currency');
    const changed = await updateService(world.app, owner, s, { currency: 'USD', price: '1000' });
    expect(changed).toMatchObject({ currency: 'USD', price: usd('1000'), branchPrices: [] });
    const [first] = (await detail(s.id)).history;
    expect(first).toMatchObject({ kind: 'currency', from: syp('150000'), to: usd('1000') });
    // New branch prices in the new currency may come with the change.
    const back = await updateService(world.app, owner, changed, {
      currency: 'SYP',
      price: '150000',
      branchPrices: [{ branchId: second, price: syp('155000') }],
    });
    expect(back.branchPrices).toEqual([{ branchId: second, price: syp('155000') }]);
  });

  it('answers 409 stale with who saved, and 404 for a service of another clinic', async () => {
    const s = await createService(world.app, owner);
    await updateService(world.app, owner, s, { price: '1' });
    const late = await put(
      world.app,
      `/billing/services/${s.id}`,
      { expectVersion: s.version, price: '2' },
      owner,
    );
    expect(late.statusCode).toBe(409);
    const stale = serviceError(late);
    expect(stale.code).toBe('stale');
    expect(typeof stale.stale?.updatedByName).toBe('string');
    const theirs = await createService(world.app, foreign.owner.cookie);
    const res = await put(
      world.app,
      `/billing/services/${theirs.id}`,
      { expectVersion: 0, price: '2' },
      owner,
    );
    expect(res.statusCode).toBe(404);
    expect((await get(world.app, `/billing/services/${theirs.id}`, owner)).statusCode).toBe(404);
  });

  it('refuses a code or an active name another service holds', async () => {
    const a = await createService(world.app, owner, { name: 'قلع ضرس', code: 'EXT' });
    const b = await createService(world.app, owner);
    const named = await put(
      world.app,
      `/billing/services/${b.id}`,
      { expectVersion: b.version, name: 'قلع ضرس' },
      owner,
    );
    expect(serviceError(named)).toMatchObject({ code: 'name_taken', serviceId: a.id });
    const coded = await put(
      world.app,
      `/billing/services/${b.id}`,
      { expectVersion: b.version, code: 'ext' },
      owner,
    );
    expect(serviceError(coded)).toMatchObject({ code: 'code_taken', serviceId: a.id });
    // A service keeps its own name and code; a code can be removed.
    const kept = await updateService(world.app, owner, a, { name: 'قلع ضرس', code: null });
    expect(kept.code).toBeNull();
  });
});

describe('deactivation (gap 48)', () => {
  it('leaves the branch list and the types, keeps its history, and comes back by name', async () => {
    const type = await createType(world.app, owner);
    const s = await createService(world.app, owner, {
      name: 'تقويم',
      appointmentTypeIds: [type.id],
    });
    const off = await updateService(world.app, owner, s, { active: false });
    expect(off).toMatchObject({ active: false, appointmentTypeIds: [] });
    const types = await listTypes(world.app, owner);
    expect(types.items.find((t) => t.id === type.id)).toMatchObject({ defaultServiceId: null });
    const list = await get(world.app, `/billing/services?branchId=${clinic.branchId}`, owner);
    expect(list.json<{ items: { id: string }[] }>().items.some((i) => i.id === s.id)).toBe(false);
    // Its name is free again; reactivating while another active service holds it is refused.
    const twin = await createService(world.app, owner, { name: 'تقويم' });
    const clash = await put(
      world.app,
      `/billing/services/${s.id}`,
      { expectVersion: off.version, active: true },
      owner,
    );
    expect(serviceError(clash)).toMatchObject({ code: 'name_taken', serviceId: twin.id });
    await updateService(world.app, owner, twin, { active: false });
    const on = await updateService(world.app, owner, off, { active: true });
    expect(on.active).toBe(true);
    expect((await detail(s.id)).history.map((h) => h.kind)).toEqual([
      'reactivated',
      'deactivated',
      'created',
    ]);
  });

  it('has no route that deletes a service', async () => {
    const s = await createService(world.app, owner);
    const res = await del(world.app, `/billing/services/${s.id}`, owner);
    expect([404, 405]).toContain(res.statusCode);
    expect((await detail(s.id)).id).toBe(s.id);
  });
});

describe('the appointment-type link (SCH-05, gap 52)', () => {
  it('links types to one service, moves a type from another with a note, and shows it on the type', async () => {
    const t1 = await createType(world.app, owner);
    const t2 = await createType(world.app, owner);
    const a = await createService(world.app, owner, { appointmentTypeIds: [t1.id, t2.id] });
    expect([...a.appointmentTypeIds].sort()).toEqual([t1.id, t2.id].sort());
    const b = await createService(world.app, owner, { appointmentTypeIds: [t1.id] });
    expect(b.moved).toEqual([{ typeId: t1.id, fromServiceId: a.id }]);
    expect((await detail(a.id)).appointmentTypeIds).toEqual([t2.id]);
    const types = (await listTypes(world.app, owner)).items;
    expect(types.find((t) => t.id === t1.id)?.defaultServiceId).toBe(b.id);
    expect(types.find((t) => t.id === t2.id)?.defaultServiceId).toBe(a.id);
    // Linking a type already linked here moves nothing; an empty list unlinks.
    const same = await updateService(world.app, owner, b, { appointmentTypeIds: [t1.id] });
    expect(same.moved).toEqual([]);
    const none = await updateService(world.app, owner, same, { appointmentTypeIds: [] });
    expect(none.appointmentTypeIds).toEqual([]);
    expect(
      (await listTypes(world.app, owner)).items.find((t) => t.id === t1.id)?.defaultServiceId,
    ).toBeNull();
  });

  it('refuses an archived type and a type of another clinic', async () => {
    const t = await createType(world.app, owner);
    const archived = await post(
      world.app,
      `/scheduling/appointment-types/${t.id}/archive`,
      { expectedUpdatedAt: t.updatedAt },
      owner,
    );
    expect(archived.statusCode).toBe(200);
    const res = await post(
      world.app,
      '/billing/services',
      serviceBody({ appointmentTypeIds: [t.id] }),
      owner,
    );
    expect(res.statusCode).toBe(400);
    expect(serviceReason(res)).toBe('appointment_type');
    const theirs = await createType(world.app, foreign.owner.cookie);
    const other = await post(
      world.app,
      '/billing/services',
      serviceBody({ appointmentTypeIds: [theirs.id] }),
      owner,
    );
    expect(serviceReason(other)).toBe('appointment_type');
  });
});

describe('audit of changes', () => {
  it('records the kinds changed with codes only', async () => {
    const t = await createType(world.app, owner);
    const s = await createService(world.app, owner, { name: 'زرعة سرية', price: '987654' });
    await updateService(world.app, owner, s, {
      price: '876543',
      appointmentTypeIds: [t.id],
      branchPrices: [{ branchId: second, price: syp('765432') }],
    });
    const rows = (await tenantAuditRows(clinic.clinicId)).filter(
      (r) => r.event === 'billing.service_changed' && r.targetId === s.id,
    );
    expect(rows.map((r) => r.data)).toEqual([
      { currency: 'SYP', changes: ['price', 'branch_price', 'types'] },
    ]);
    const text = JSON.stringify(rows.map((r) => r.data));
    for (const secret of ['زرعة', '876543', '765432', '987654']) {
      expect(text).not.toContain(secret);
    }
  });
});
