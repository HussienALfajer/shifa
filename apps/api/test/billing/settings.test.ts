// Spec A-06 criteria 1–4, 32, 33, 52 (slice A-06-02; contract rows «إعدادات الفوترة», Guards card,
// Open the dialog, «صندوقي» noKey): the billing settings (currencies per branch, cash units and
// notes, base currency and its lock, SYP display, limits, expense categories) and the branch's
// billing context; the ten `billing.*` keys in the session with the spec's role defaults and
// toggles; 409 `stale`, `base_locked`, `name_taken`; 400 reasons `last_currency`,
// `override_max_bound`, `cash_unit`, `percent`, `max_categories`; audit rows with codes only.
import { BillingContext, BillingSettings } from '@shifa/contracts';
import { billingBaseChange, billingSetup } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { FixedClock } from '@shifa/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supportTabOn } from '../patients/reads-support.ts';
import { get, patch, post, put } from '../scheduling/support.ts';
import {
  activeMember,
  addBranch,
  type Clinic,
  type TeamWorld,
  teamWorld,
  tenantAuditRows,
} from '../team/support.ts';

let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let second: string;
let desk: { cookie: string; membershipId: string };
let doctor: { cookie: string; membershipId: string };
let assistant: { cookie: string };
let accountant: { cookie: string };
let deskOfSecond: { cookie: string };

beforeAll(async () => {
  world = await teamWorld(new FixedClock(new Date()), 2026_12_61, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  second = await addBranch(clinic.clinicId, 'فرع العزيزية');
  const at = (role: 'receptionist' | 'doctor' | 'assistant' | 'accountant', branchId: string) =>
    activeMember(world, clinic, [{ role, branchId }]);
  desk = await at('receptionist', clinic.branchId);
  doctor = await at('doctor', clinic.branchId);
  assistant = await at('assistant', clinic.branchId);
  accountant = await at('accountant', clinic.branchId);
  deskOfSecond = await at('receptionist', second);
}, 180_000);

afterAll(async () => {
  await world.app.app.close();
});

function errorOf(res: LightMyRequestResponse) {
  return res.json<{
    error: {
      code: string;
      details?: { path: string; reason?: string }[];
      firstPostingAt?: string;
      stale?: { updatedAt: string; updatedByName: string | null };
    };
  }>().error;
}

async function settings(cookie = owner): Promise<BillingSettings> {
  const res = await get(world.app, '/billing/settings', cookie);
  if (res.statusCode !== 200) throw new Error(`settings: ${String(res.statusCode)} ${res.body}`);
  return BillingSettings.parse(res.json());
}

async function save(body: Record<string, unknown>, cookie = owner) {
  const version = (await settings()).version;
  return put(world.app, '/billing/settings', { expectVersion: version, ...body }, cookie);
}

const contextOf = (branchId: string, cookie = owner) =>
  get(world.app, `/billing/context?branchId=${branchId}`, cookie);

const keysOf = async (cookie: string) =>
  (await get(world.app, '/auth/session', cookie))
    .json<{ permissions: string[] }>()
    .permissions.filter((k) => k.startsWith('billing.'));

describe('the billing permission keys (spec A-06 Permissions)', () => {
  it('gives each role its defaults', async () => {
    expect(await keysOf(owner)).toEqual([
      'billing.cash.approve',
      'billing.cash.session',
      'billing.charge',
      'billing.discount.above_limit',
      'billing.rates.manage',
      'billing.rates.override',
      'billing.refund',
      'billing.setup.manage',
      'billing.view',
      'billing.void',
    ]);
    expect(await keysOf(desk.cookie)).toEqual([
      'billing.cash.session',
      'billing.charge',
      'billing.view',
    ]);
    // The doctor charges (a toggle) and has no drawer by default («صندوقي» noKey).
    expect(await keysOf(doctor.cookie)).toEqual(['billing.charge', 'billing.view']);
    expect(await keysOf(assistant.cookie)).toEqual([]);
    expect(await keysOf(accountant.cookie)).toEqual([
      'billing.cash.approve',
      'billing.cash.session',
      'billing.charge',
      'billing.discount.above_limit',
      'billing.rates.manage',
      'billing.rates.override',
      'billing.refund',
      'billing.view',
      'billing.void',
    ]);
  });

  it('switches the sensitive keys per member', async () => {
    const res = await patch(
      world.app,
      `/team/members/${doctor.membershipId}`,
      { permissions: [{ key: 'billing.cash.session', granted: true }] },
      owner,
    );
    expect(res.statusCode).toBe(200);
    expect(await keysOf(doctor.cookie)).toContain('billing.cash.session');
    const rates = await patch(
      world.app,
      `/team/members/${desk.membershipId}`,
      { permissions: [{ key: 'billing.rates.manage', granted: true }] },
      owner,
    );
    expect(rates.statusCode).toBe(200);
    expect(await keysOf(desk.cookie)).toContain('billing.rates.manage');
  });
});

describe('GET /billing/settings', () => {
  it('starts from the defaults of OD-09 and the spec', async () => {
    const body = await settings();
    expect(body.branches.map((b) => b.branchId).sort()).toEqual([clinic.branchId, second].sort());
    for (const b of body.branches) {
      expect(b).toMatchObject({ enabled: ['SYP', 'TRY', 'USD'], lockedOn: [] });
    }
    expect(body.cashUnits).toEqual([
      { currency: 'SYP', unit: '10', notes: ['10', '25', '50', '100', '200', '500'] },
      { currency: 'TRY', unit: '5', notes: ['5', '10', '20', '50', '100', '200'] },
      { currency: 'USD', unit: '1', notes: ['1', '2', '5', '10', '20', '50', '100'] },
    ]);
    expect(body).toMatchObject({
      rounding: 'nearest_patient_favour',
      base: { currency: 'USD', locked: false, firstPostingAt: null },
      sypDisplay: false,
      staleHours: 8,
      confirmChangePct: '10',
      overrideMaxPct: '3',
      discountLimitPct: '10',
      closeThresholdUnits: 2,
      expenseCategories: [],
      updatedAt: null,
      updatedByName: null,
      version: 0,
    });
  });

  it('is the owner’s: reception and the accountant are refused, a support session reads', async () => {
    expect((await get(world.app, '/billing/settings', desk.cookie)).statusCode).toBe(403);
    expect((await get(world.app, '/billing/settings', accountant.cookie)).statusCode).toBe(403);
    const support = await supportTabOn(world, clinic);
    expect((await settings(support.tab)).version).toBeGreaterThanOrEqual(0);
    const write = await put(world.app, '/billing/settings', { expectVersion: 0 }, support.tab);
    expect(write.statusCode).toBe(403);
  });
});

describe('PUT /billing/settings', () => {
  it('turns a currency off in one branch and keeps at least one on', async () => {
    const res = await save({ branches: [{ branchId: second, enabled: ['USD', 'SYP'] }] });
    expect(res.statusCode).toBe(200);
    const body = BillingSettings.parse(res.json());
    expect(body.branches.find((b) => b.branchId === second)?.enabled).toEqual(['SYP', 'USD']);
    expect(body.branches.find((b) => b.branchId === clinic.branchId)?.enabled).toEqual([
      'SYP',
      'TRY',
      'USD',
    ]);
    expect(body.version).toBe(1);
    expect(body.updatedByName).not.toBeNull();
    const none = await save({ branches: [{ branchId: second, enabled: [] }] });
    expect(none.statusCode).toBe(400);
    expect(errorOf(none).details?.[0]?.reason).toBe('last_currency');
    const foreign = await world.clinic();
    const other = await save({ branches: [{ branchId: foreign.branchId, enabled: ['USD'] }] });
    expect(other.statusCode).toBe(404);
  });

  it('changes a cash unit and the limits, and refuses values out of bounds', async () => {
    const res = await save({
      cashUnits: [{ currency: 'SYP', unit: '50.00' }],
      sypDisplay: true,
      staleHours: 6,
      confirmChangePct: '15',
      overrideMaxPct: '2.5',
      discountLimitPct: '20',
      closeThresholdUnits: 3,
    });
    expect(res.statusCode).toBe(200);
    expect(BillingSettings.parse(res.json())).toMatchObject({
      sypDisplay: true,
      staleHours: 6,
      confirmChangePct: '15',
      overrideMaxPct: '2.5',
      discountLimitPct: '20',
      closeThresholdUnits: 3,
    });
    expect(BillingSettings.parse(res.json()).cashUnits[0]?.unit).toBe('50');
    const cases: [Record<string, unknown>, string][] = [
      [{ overrideMaxPct: '11' }, 'override_max_bound'],
      [{ cashUnits: [{ currency: 'USD', unit: '0.001' }] }, 'cash_unit'],
      [{ cashUnits: [{ currency: 'USD', unit: '0' }] }, 'cash_unit'],
      [{ cashUnits: [{ currency: 'TRY', unit: '1001' }] }, 'cash_unit'],
      [{ discountLimitPct: '101' }, 'percent'],
    ];
    for (const [body, reason] of cases) {
      const bad = await save(body);
      expect(bad.statusCode, reason).toBe(400);
      expect(
        errorOf(bad).details?.some((d) => d.reason === reason),
        reason,
      ).toBe(true);
    }
    const hours = await save({ staleHours: 25 });
    expect(hours.statusCode).toBe(400);
    const float = await save({ overrideMaxPct: 3 });
    expect(float.statusCode).toBe(400);
  });

  it('answers 409 stale with who saved, and writes nothing', async () => {
    const before = await settings();
    const res = await put(
      world.app,
      '/billing/settings',
      { expectVersion: before.version - 1, sypDisplay: false },
      owner,
    );
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'stale' });
    expect(errorOf(res).stale?.updatedAt).toBe(before.updatedAt);
    expect((await settings()).sypDisplay).toBe(before.sypDisplay);
  });

  it('archives, restores and orders expense categories, unique while active', async () => {
    const add = await save({
      expenseCategories: [
        { label: 'قرطاسية', archived: false },
        { label: 'تنظيف', archived: false },
      ],
    });
    expect(add.statusCode).toBe(200);
    const [a, b] = BillingSettings.parse(add.json()).expenseCategories;
    expect([a?.label, b?.label]).toEqual(['قرطاسية', 'تنظيف']);
    if (!a || !b) throw new Error('categories not saved');
    const archive = await save({
      expenseCategories: [
        { id: b.id, label: 'تنظيف وتعقيم', archived: false },
        { id: a.id, label: 'قرطاسية', archived: true },
      ],
    });
    expect(archive.statusCode).toBe(200);
    expect(BillingSettings.parse(archive.json()).expenseCategories).toEqual([
      { id: b.id, label: 'تنظيف وتعقيم', archived: false, useCount: 0 },
      { id: a.id, label: 'قرطاسية', archived: true, useCount: 0 },
    ]);
    // An archived label may be typed again; two active ones may not.
    const again = await save({
      expenseCategories: [
        { id: b.id, label: 'تنظيف وتعقيم', archived: false },
        { id: a.id, label: 'قرطاسية', archived: true },
        { label: 'قرطاسية', archived: false },
      ],
    });
    expect(again.statusCode).toBe(200);
    const twice = await save({
      expenseCategories: [
        { id: a.id, label: 'قرطاسية', archived: false },
        { id: b.id, label: 'تنظيف وتعقيم', archived: false },
      ],
    });
    expect(twice.statusCode).toBe(409);
    expect(errorOf(twice).code).toBe('name_taken');
    const many = await save({
      expenseCategories: Array.from({ length: 21 }, (_, i) => ({
        label: `فئة ${String(i)}`,
        archived: false,
      })),
    });
    expect(many.statusCode).toBe(400);
    expect(errorOf(many).details?.[0]?.reason).toBe('max_categories');
  });

  it('audits the fields changed with codes and short values only, never a label', async () => {
    const rows = (await tenantAuditRows(clinic.clinicId)).filter(
      (r) => r.event === 'billing.settings_changed',
    );
    expect(rows.length).toBeGreaterThanOrEqual(4);
    const text = JSON.stringify(rows.map((r) => r.data));
    expect(text).toContain('staleHours');
    expect(text).not.toContain('قرطاسية');
    expect(text).not.toContain('تنظيف');
  });
});

describe('POST /billing/settings/base', () => {
  it('changes the base before the first posting with a reason kept off the audit', async () => {
    const { version } = await settings();
    const res = await post(
      world.app,
      '/billing/settings/base',
      { currency: 'TRY', expectVersion: version, reason: 'العيادة في اعزاز تحاسب بالليرة' },
      owner,
    );
    expect(res.statusCode).toBe(200);
    expect(BillingSettings.parse(res.json()).base).toEqual({
      currency: 'TRY',
      locked: false,
      firstPostingAt: null,
    });
    const db = superuserDb(workerDatabaseName());
    const [change] = await db
      .select()
      .from(billingBaseChange)
      .where(eq(billingBaseChange.tenantId, clinic.clinicId));
    expect(change).toMatchObject({ fromCurrency: 'USD', toCurrency: 'TRY' });
    const [audit] = (await tenantAuditRows(clinic.clinicId)).filter(
      (r) => r.event === 'billing.base_changed',
    );
    expect(audit?.data).toEqual({ from: 'USD', to: 'TRY' });
  });

  it('refuses a change after the first posting with 409 base_locked', async () => {
    const posted = new Date('2026-12-11T08:00:00Z');
    await superuserDb(workerDatabaseName())
      .update(billingSetup)
      .set({ firstPostingAt: posted })
      .where(eq(billingSetup.tenantId, clinic.clinicId));
    const before = await settings();
    expect(before.base).toEqual({
      currency: 'TRY',
      locked: true,
      firstPostingAt: posted.toISOString(),
    });
    const res = await post(
      world.app,
      '/billing/settings/base',
      { currency: 'USD', expectVersion: before.version, reason: 'تصحيح' },
      owner,
    );
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({
      code: 'base_locked',
      firstPostingAt: posted.toISOString(),
    });
    expect((await settings()).base.currency).toBe('TRY');
  });

  it('is the owner’s', async () => {
    const res = await post(
      world.app,
      '/billing/settings/base',
      { currency: 'USD', expectVersion: 0, reason: 'x' },
      accountant.cookie,
    );
    expect(res.statusCode).toBe(403);
  });
});

describe('GET /billing/context', () => {
  it('gives a billing screen the branch’s currencies, units, limits and paper', async () => {
    const res = await contextOf(second);
    expect(res.statusCode).toBe(200);
    const body = BillingContext.parse(res.json());
    expect(body).toMatchObject({
      branchId: second,
      enabled: ['SYP', 'USD'],
      base: 'TRY',
      sypDisplay: true,
      staleHours: 6,
      confirmChangePct: '15',
      overrideMaxPct: '2.5',
      discountLimitPct: '20',
      closeThresholdUnits: 3,
      receiptWidth: '80',
      session: null,
    });
    expect(body.cashUnits.find((u) => u.currency === 'SYP')?.unit).toBe('50');
  });

  it('reaches members with billing.view in the branch only', async () => {
    expect((await contextOf(clinic.branchId, desk.cookie)).statusCode).toBe(200);
    expect((await contextOf(clinic.branchId, doctor.cookie)).statusCode).toBe(200);
    expect((await contextOf(clinic.branchId, accountant.cookie)).statusCode).toBe(200);
    expect((await contextOf(clinic.branchId, assistant.cookie)).statusCode).toBe(403);
    const elsewhere = await contextOf(clinic.branchId, deskOfSecond.cookie);
    expect(elsewhere.statusCode).toBe(403);
    expect(errorOf(elsewhere).code).toBe('branch_not_held');
    const foreign = await world.clinic();
    expect((await contextOf(foreign.branchId)).statusCode).toBe(404);
  });
});
