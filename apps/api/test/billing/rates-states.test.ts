// Spec A-06 criteria 5, 7, 8 (slice A-06-03; contract rows «أسعار اليوم» `stale` and
// `noneToday`, «الدفع» `stale`, `noRate` and the override bound): states read from older rows,
// which the API cannot enter (only now or later today), so they are written here as the
// superuser; the bound of a payment's own rate that A-06-06 calls (the rate in force, or the last
// before today when there is none today); rates are append-only by privilege.
import { RatesNow } from '@shifa/contracts';
import { exchangeRate, type Tx } from '@shifa/db';
import { superuserDb, testDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BillingRatesService } from '../../src/modules/billing/rates.service.ts';
import { get, post } from '../scheduling/support.ts';
import { HOUR, type RatesWorld, ratesWorld, tileOf } from './rates-support.ts';

let w: RatesWorld;

beforeAll(async () => {
  w = await ratesWorld(2026_12_64);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

async function now(clinic = w.foreign): Promise<RatesNow> {
  const res = await get(
    w.world.app,
    `/billing/rates/now?branchId=${clinic.branchId}`,
    clinic.owner.cookie,
  );
  if (res.statusCode !== 200) throw new Error(`now: ${String(res.statusCode)} ${res.body}`);
  return RatesNow.parse(res.json());
}

const hoursAgo = (hours: number) => new Date(w.start.getTime() - hours * HOUR);

function check(clinic: RatesWorld['clinic'], currency: 'SYP' | 'TRY', rate: string) {
  const service = w.world.app.app.get(BillingRatesService);
  return testDb().withTenant(
    { tenantId: clinic.clinicId, branchId: clinic.branchId, userId: w.accountant.userId },
    (tx: Tx) =>
      service.checkOverride(tx, {
        tenantId: clinic.clinicId,
        branchId: clinic.branchId,
        currency,
        rate,
      }),
  );
}

describe('states from older rows', () => {
  it('is stale after the clinic’s hours and none_today with the old rate beside it', async () => {
    const author = w.accountant.userId;
    await superuserDb(workerDatabaseName())
      .insert(exchangeRate)
      .values([
        // 9 hours ago: 01:xx today in the branch's zone.
        {
          tenantId: w.foreign.clinicId,
          baseCurrency: 'USD',
          currency: 'SYP',
          receive: '140',
          give: '140',
          effectiveAt: hoursAgo(9),
          createdBy: author,
          createdAt: hoursAgo(9),
        },
        // 20 hours ago: yesterday.
        {
          tenantId: w.foreign.clinicId,
          baseCurrency: 'USD',
          currency: 'TRY',
          receive: '40',
          give: '40',
          effectiveAt: hoursAgo(20),
          createdBy: author,
          createdAt: hoursAgo(20),
        },
      ]);
    const body = await now();
    expect(tileOf(body, 'SYP')).toMatchObject({ state: 'stale' });
    expect(tileOf(body, 'SYP')?.current?.receive).toBe('140');
    expect(tileOf(body, 'TRY')).toMatchObject({ state: 'none_today', current: null });
    expect(tileOf(body, 'TRY')?.lastRateBeforeToday?.receive).toBe('40');
    // The other clinic's rates never show in this one.
    expect(tileOf(await now(w.clinic), 'SYP')).toMatchObject({
      state: 'none_today',
      lastRateBeforeToday: null,
    });
  });
});

describe('override bound (called by A-06-06)', () => {
  it('measures a deviation from the rate in force, within the clinic’s maximum', async () => {
    const res = await post(
      w.world.app,
      '/billing/rates',
      { scope: 'clinic', currency: 'SYP', receive: '166.5' },
      w.clinic.owner.cookie,
    );
    expect(res.statusCode).toBe(201);
    // In force: 166.5; the default maximum is 3%.
    await expect(check(w.clinic, 'SYP', '171.495')).resolves.toEqual({
      reference: '166.5',
      maxPct: '3',
    });
    for (const rate of ['171.5', '150']) {
      await expect(check(w.clinic, 'SYP', rate)).rejects.toMatchObject({
        status: 400,
        issues: [{ reason: 'override_out_of_bound' }],
        figures: { maxPct: '3' },
      });
    }
  });

  it('measures from the last rate before today when there is none today, and refuses with none', async () => {
    await expect(check(w.foreign, 'TRY', '41')).resolves.toEqual({ reference: '40', maxPct: '3' });
    await expect(check(w.foreign, 'TRY', '41.3')).rejects.toMatchObject({ status: 400 });
    await expect(check(w.clinic, 'TRY', '41')).rejects.toMatchObject({
      issues: [{ reason: 'override_out_of_bound' }],
    });
  });
});

describe('the rate a new one follows (review A-06-03)', () => {
  const enter = (body: Record<string, unknown>) =>
    post(w.world.app, '/billing/rates', { scope: 'clinic', ...body }, w.clinic.owner.cookie);
  const later = () => new Date(w.start.getTime() + 2 * HOUR).toISOString();

  it('measures from the rate in force, never from one scheduled later today', async () => {
    expect((await enter({ currency: 'TRY', receive: '100' })).statusCode).toBe(201);
    const scheduled = await enter({
      currency: 'TRY',
      receive: '120',
      effectiveAt: later(),
      confirmLargeChange: true,
      reason: 'موعد السوق',
    });
    expect(scheduled.statusCode).toBe(201);
    const jump = await enter({ currency: 'TRY', receive: '119' });
    expect(jump.statusCode).toBe(409);
    expect(jump.json<{ error: { changePct: string } }>().error.changePct).toBe('19.00');
    const small = await enter({ currency: 'TRY', receive: '101' });
    expect(small.json<{ rate: { changePct: string } }>().rate.changePct).toBe('1.00');
  });

  it('keeps a reason only for a change over the limit, and confirms a give side cut far', async () => {
    const small = await enter({
      currency: 'TRY',
      receive: '101.5',
      confirmLargeChange: true,
      reason: 'لا داعي',
    });
    expect(small.json<{ rate: { reason: string | null } }>().rate.reason).toBeNull();
    const giveCut = await enter({ currency: 'TRY', receive: '101.5', give: '80' });
    expect(giveCut.statusCode).toBe(409);
  });

  it('ends only a branch rate in force now, not one scheduled later', async () => {
    const branchRate = await post(
      w.world.app,
      '/billing/rates',
      {
        scope: 'branch',
        branchId: w.second,
        currency: 'SYP',
        receive: '167',
        effectiveAt: later(),
      },
      w.clinic.owner.cookie,
    );
    expect(branchRate.statusCode).toBe(201);
    const end = await post(
      w.world.app,
      '/billing/rates',
      { scope: 'branch', branchId: w.second, currency: 'SYP', endsBranchOverride: true },
      w.clinic.owner.cookie,
    );
    expect(end.statusCode).toBe(409);
  });

  it('refuses an override rate that is not a rate', async () => {
    await expect(check(w.clinic, 'SYP', '1e3')).rejects.toMatchObject({
      issues: [{ reason: 'rate' }],
    });
  });
});

describe('append-only', () => {
  it('gives the application role no UPDATE or DELETE on rates', async () => {
    const rows = await superuserDb(workerDatabaseName()).execute<{ privilege_type: string }>(
      sql`select privilege_type from information_schema.role_table_grants where grantee = 'shifa_app' and table_name = 'exchange_rate' order by 1`,
    );
    expect(rows.rows.map((r) => r.privilege_type)).toEqual(['INSERT', 'SELECT']);
  });
});
