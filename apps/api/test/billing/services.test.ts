// Spec A-06 criteria 10, 51, 33 (slice A-06-04a; contract rows «الأسعار والخدمات» The list, New
// service, «أضف خدمة»): a service is added with a price in one currency and its own price per
// branch in that currency; active names (folded) and given codes are unique in the clinic, with
// the service that holds them; reception reads the active services with its branch's price
// applied; the owner searches the list with the text in the body; audit rows carry codes only
// (edits, currency change, deactivation, types and history: services-changes.test.ts).
import { BranchServiceList, ServicePage, ServiceSaved } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { get, post } from '../scheduling/support.ts';
import type { Clinic, TeamWorld } from '../team/support.ts';
import { tenantAuditRows } from '../team/support.ts';
import { errorOf, type RatesWorld, ratesWorld } from './rates-support.ts';
import { createService, serviceBody, serviceError, serviceReason } from './services-support.ts';

let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let second: string;
let desk: RatesWorld['desk'];
let doctor: RatesWorld['desk'];
let assistant: RatesWorld['desk'];
let accountant: RatesWorld['desk'];
let deskOfSecond: RatesWorld['desk'];
let foreign: Clinic;

beforeAll(async () => {
  const w = await ratesWorld(2026_12_64);
  ({ world, clinic, second, desk, doctor, assistant, accountant, deskOfSecond, foreign } = w);
  owner = clinic.owner.cookie;
}, 180_000);

afterAll(async () => {
  await world.app.app.close();
});

const search = (body: Record<string, unknown>, cookie = owner) =>
  post(world.app, '/billing/services/search', body, cookie);

async function page(body: Record<string, unknown>): Promise<ServicePage> {
  const res = await search(body);
  if (res.statusCode !== 200) throw new Error(`search: ${String(res.statusCode)} ${res.body}`);
  return ServicePage.parse(res.json());
}

async function branchList(branchId: string, cookie = owner): Promise<BranchServiceList> {
  const res = await get(world.app, `/billing/services?branchId=${branchId}`, cookie);
  if (res.statusCode !== 200) throw new Error(`list: ${String(res.statusCode)} ${res.body}`);
  return BranchServiceList.parse(res.json());
}

describe('POST /billing/services', () => {
  it('adds a service with its price, a branch price in its currency and no use yet', async () => {
    const res = await post(
      world.app,
      '/billing/services',
      {
        name: 'كشف عام',
        code: 'GEN-1',
        currency: 'SYP',
        price: '150000',
        branchPrices: [{ branchId: second, price: { currency: 'SYP', minor: '175000' } }],
      },
      owner,
    );
    expect(res.statusCode).toBe(201);
    const saved = ServiceSaved.parse(res.json());
    expect(saved).toMatchObject({
      name: 'كشف عام',
      code: 'GEN-1',
      currency: 'SYP',
      price: { currency: 'SYP', minor: '150000' },
      branchPrices: [{ branchId: second, price: { currency: 'SYP', minor: '175000' } }],
      appointmentTypeIds: [],
      active: true,
      usedCount: 0,
      version: 0,
      moved: [],
    });
    expect(saved.updatedByName).toEqual(expect.any(String));
  });

  it('refuses an active name taken after folding, with the service holding it', async () => {
    const held = await createService(world.app, owner, { name: 'تنظيف أسنان', code: 'CLN' });
    const res = await post(
      world.app,
      '/billing/services',
      serviceBody({ name: '  تنظيف   اسنان ' }),
      owner,
    );
    expect(res.statusCode).toBe(409);
    expect(serviceError(res)).toMatchObject({
      code: 'name_taken',
      serviceId: held.id,
      serviceCode: 'CLN',
      existingName: 'تنظيف أسنان',
    });
    // An inactive service's name may be used again.
    const gone = await createService(world.app, owner, { name: 'حشوة قديمة', active: false });
    expect(gone.active).toBe(false);
    const again = await post(
      world.app,
      '/billing/services',
      serviceBody({ name: 'حشوة قديمة' }),
      owner,
    );
    expect(again.statusCode).toBe(201);
  });

  it('refuses a code another service has, active or not, whatever its case', async () => {
    const held = await createService(world.app, owner, { code: 'XR-9', active: false });
    const res = await post(world.app, '/billing/services', serviceBody({ code: 'xr-9' }), owner);
    expect(res.statusCode).toBe(409);
    expect(serviceError(res)).toMatchObject({
      code: 'code_taken',
      serviceId: held.id,
      serviceCode: 'XR-9',
    });
    // Codes are optional: many services have none.
    await createService(world.app, owner);
    await createService(world.app, owner);
  });

  it('refuses a branch price in another currency, and a branch the clinic does not have', async () => {
    const other = await post(
      world.app,
      '/billing/services',
      serviceBody({
        branchPrices: [{ branchId: second, price: { currency: 'USD', minor: '1000' } }],
      }),
      owner,
    );
    expect(other.statusCode).toBe(400);
    expect(serviceReason(other)).toBe('branch_price_currency');
    const notOurs = await post(
      world.app,
      '/billing/services',
      serviceBody({
        branchPrices: [{ branchId: foreign.branchId, price: { currency: 'SYP', minor: '1000' } }],
      }),
      owner,
    );
    expect(notOurs.statusCode).toBe(400);
    expect(serviceReason(notOurs)).toBe('branch');
  });

  it('refuses a price that is not whole minor units, and unknown fields', async () => {
    for (const body of [
      serviceBody({ price: '15.5' }),
      serviceBody({ price: 1500 }),
      serviceBody({ price: '-100' }),
      serviceBody({ deletedAt: null }),
      serviceBody({ currency: 'EUR' }),
    ]) {
      expect((await post(world.app, '/billing/services', body, owner)).statusCode).toBe(400);
    }
  });

  it('is the owner’s (billing.setup.manage)', async () => {
    for (const who of [desk, doctor, assistant, accountant]) {
      const res = await post(world.app, '/billing/services', serviceBody(), who.cookie);
      expect(res.statusCode).toBe(403);
    }
  });
});

describe('GET /billing/services (the branch’s prices)', () => {
  it('lists the active services by name with the branch’s own price where it has one', async () => {
    const mine = await branchList(clinic.branchId);
    const there = await branchList(second);
    const exam = (list: BranchServiceList) => list.items.find((s) => s.name === 'كشف عام');
    expect(exam(mine)).toMatchObject({
      code: 'GEN-1',
      currency: 'SYP',
      price: { currency: 'SYP', minor: '150000' },
      priceSource: 'clinic',
    });
    expect(exam(there)).toMatchObject({
      price: { currency: 'SYP', minor: '175000' },
      priceSource: 'branch',
    });
    expect(mine.items.some((s) => s.name === 'حشوة قديمة')).toBe(true);
    expect(mine.items.every((s) => s.code !== 'XR-9')).toBe(true);
    const names = mine.items.map((s) => s.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ar')));
  });

  it('reaches members with billing.charge in the branch only', async () => {
    for (const who of [desk, doctor, accountant]) {
      const res = await get(world.app, `/billing/services?branchId=${clinic.branchId}`, who.cookie);
      expect(res.statusCode).toBe(200);
    }
    const denied = await get(
      world.app,
      `/billing/services?branchId=${clinic.branchId}`,
      assistant.cookie,
    );
    expect(denied.statusCode).toBe(403);
    const elsewhere = await get(
      world.app,
      `/billing/services?branchId=${clinic.branchId}`,
      deskOfSecond.cookie,
    );
    expect(elsewhere.statusCode).toBe(403);
    expect(errorOf(elsewhere).code).toBe('branch_not_held');
    expect((await branchList(second, deskOfSecond.cookie)).items.length).toBeGreaterThan(0);
    const notOurs = await get(world.app, `/billing/services?branchId=${foreign.branchId}`, owner);
    expect(notOurs.statusCode).toBe(404);
  });

  it('never shows another clinic’s services', async () => {
    await createService(world.app, foreign.owner.cookie, { name: 'خدمة عيادة أخرى' });
    const mine = await branchList(clinic.branchId);
    expect(mine.items.some((s) => s.name === 'خدمة عيادة أخرى')).toBe(false);
  });
});

describe('POST /billing/services/search', () => {
  it('finds by part of the folded name or the start of the code, active first, and pages', async () => {
    const byName = await page({ text: 'اسنان' });
    expect(byName.items.map((s) => s.name)).toEqual(['تنظيف أسنان']);
    const byCode = await page({ text: 'gen' });
    expect(byCode.items.map((s) => s.code)).toEqual(['GEN-1']);
    const inactive = await page({ active: 'false' });
    expect(inactive.items.every((s) => !s.active)).toBe(true);
    expect(inactive.items.map((s) => s.code)).toContain('XR-9');
    const all = await page({ active: 'all', limit: 3 });
    expect(all.total).toBeGreaterThan(3);
    expect(all.items).toHaveLength(3);
    expect(all.items[0]?.active).toBe(true);
    const rest = await page({ active: 'all', limit: 100, cursor: all.nextCursor ?? '' });
    expect(rest.items).toHaveLength(all.total - 3);
    expect(rest.nextCursor).toBeNull();
    expect(rest.items.at(-1)?.active).toBe(false);
    // Active ones by default.
    expect((await page({})).items.every((s) => s.active)).toBe(true);
  });

  it('is the owner’s (billing.setup.manage), and lists one clinic only', async () => {
    for (const who of [desk, doctor, assistant, accountant]) {
      expect((await search({}, who.cookie)).statusCode).toBe(403);
    }
    expect((await page({ text: 'عيادة أخرى' })).items).toEqual([]);
  });
});

describe('audit', () => {
  it('records each added service with codes only: no name, code or amount', async () => {
    const saved = await createService(world.app, owner, {
      name: 'تبييض سري',
      code: 'WHT-7',
      currency: 'USD',
      price: '12345',
    });
    const rows = (await tenantAuditRows(clinic.clinicId)).filter((r) =>
      r.event.startsWith('billing.service_'),
    );
    const last = rows.at(-1);
    expect(last?.event).toBe('billing.service_created');
    expect(last?.targetId).toBe(saved.id);
    expect(last?.data).toEqual({ currency: 'USD', branchPrices: 0, types: 0, active: true });
    const text = JSON.stringify(rows.map((r) => r.data));
    for (const secret of ['تبييض', 'WHT-7', '12345', 'كشف', '150000']) {
      expect(text).not.toContain(secret);
    }
  });
});
