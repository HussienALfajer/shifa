// Spec A-06 criteria 5–8, 33, 34, 50 (slice A-06-03; contract rows «أسعار اليوم», «أسعار الصرف»,
// the no-rate and stale rows of «الدفع», the override bound check): rates entered by hand,
// append-only, per clinic with a branch override and its end; the rate in force and its state per
// branch (`GET /billing/rates/now`); the history with each rate's change (`GET /billing/rates`);
// guards `give_above_receive`, `old_pound`, 409 `large_change` with a required reason, `not_today`;
// the `billing.rates` signal; audit rows with codes only (states from older rows and the override
// bound: rates-states.test.ts).
import { type BillingRate, BillingRatesSignal, RateHistory, RatesNow } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supportTabOn } from '../patients/reads-support.ts';
import { outboxCursor, staffChannel } from '../realtime/support.ts';
import { get, post, put } from '../scheduling/support.ts';
import type { Clinic, TeamWorld } from '../team/support.ts';
import { tenantAuditRows } from '../team/support.ts';
import { errorOf, HOUR, type RatesWorld, ratesWorld, reasonOf, tileOf } from './rates-support.ts';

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
let START: Date;
let DAY_END: Date;

beforeAll(async () => {
  const w = await ratesWorld(2026_12_63);
  ({ world, clinic, second, desk, doctor, assistant, accountant, deskOfSecond, foreign } = w);
  START = w.start;
  DAY_END = w.dayEnd;
  owner = clinic.owner.cookie;
}, 180_000);

afterAll(async () => {
  await world.app.app.close();
});

async function now(branchId = clinic.branchId, cookie = owner): Promise<RatesNow> {
  const res = await get(world.app, `/billing/rates/now?branchId=${branchId}`, cookie);
  if (res.statusCode !== 200) throw new Error(`now: ${String(res.statusCode)} ${res.body}`);
  return RatesNow.parse(res.json());
}

const enter = (body: Record<string, unknown>, cookie = owner) =>
  post(world.app, '/billing/rates', { scope: 'clinic', ...body }, cookie);

async function entered(body: Record<string, unknown>, cookie = owner): Promise<BillingRate> {
  const res = await enter(body, cookie);
  if (res.statusCode !== 201) throw new Error(`enter: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ rate: BillingRate }>().rate;
}

describe('GET /billing/rates/now', () => {
  it('starts with no rate today for each non-base currency; the base needs none', async () => {
    const body = await now();
    expect(body.base).toBe('USD');
    expect(body.enabled).toEqual(['SYP', 'TRY', 'USD']);
    expect(body.staleHours).toBe(8);
    expect(body.serverTime).toBe(START.toISOString());
    expect(body.rates.map((r) => r.currency)).toEqual(['SYP', 'TRY']);
    for (const tile of body.rates) {
      expect(tile).toMatchObject({
        state: 'none_today',
        current: null,
        clinicRate: null,
        lastRateBeforeToday: null,
      });
    }
    expect(body.next).toEqual([]);
  });

  it('reaches members with billing.view in the branch only', async () => {
    for (const who of [desk, doctor, accountant]) {
      const res = await get(
        world.app,
        `/billing/rates/now?branchId=${clinic.branchId}`,
        who.cookie,
      );
      expect(res.statusCode).toBe(200);
    }
    const denied = await get(
      world.app,
      `/billing/rates/now?branchId=${clinic.branchId}`,
      assistant.cookie,
    );
    expect(denied.statusCode).toBe(403);
    const elsewhere = await get(
      world.app,
      `/billing/rates/now?branchId=${clinic.branchId}`,
      deskOfSecond.cookie,
    );
    expect(elsewhere.statusCode).toBe(403);
    expect(errorOf(elsewhere).code).toBe('branch_not_held');
    const notOurs = await get(world.app, `/billing/rates/now?branchId=${foreign.branchId}`, owner);
    expect(notOurs.statusCode).toBe(404);
  });
});

describe('POST /billing/rates', () => {
  it('enters the first rate with no guard; one value fills receive and give', async () => {
    const res = await enter({ currency: 'SYP', receive: '145.25', note: 'سعر الصباح' });
    expect(res.statusCode).toBe(201);
    const { rate, now: after } = res.json<{ rate: BillingRate; now: RatesNow }>();
    expect(rate).toMatchObject({
      currency: 'SYP',
      receive: '145.25',
      give: '145.25',
      scope: 'clinic',
      branchId: null,
      source: 'manual',
      note: 'سعر الصباح',
      reason: null,
      changePct: null,
      endsBranchOverride: false,
      effectiveAt: START.toISOString(),
    });
    expect(rate.authorName).toEqual(expect.any(String));
    const tile = tileOf(RatesNow.parse(after), 'SYP');
    expect(tile?.state).toBe('fresh');
    expect(tile?.current?.id).toBe(rate.id);
  });

  it('splits the give rate below receive, and refuses give above receive', async () => {
    const split = await entered({ currency: 'SYP', receive: '145.50', give: '144.50' });
    expect(split).toMatchObject({ receive: '145.5', give: '144.5', changePct: '0.17' });
    const above = await enter({ currency: 'SYP', receive: '145', give: '146' });
    expect(above.statusCode).toBe(400);
    expect(reasonOf(above)).toBe('give_above_receive');
  });

  it('refuses a value about ×100 or ÷100 of the previous one, even confirmed', async () => {
    for (const receive of ['14550', '1.455']) {
      const res = await enter({
        currency: 'SYP',
        receive,
        confirmLargeChange: true,
        reason: 'تأكيد',
      });
      expect(res.statusCode).toBe(400);
      expect(reasonOf(res)).toBe('old_pound');
      expect(errorOf(res).previous).toBe('145.5');
    }
  });

  it('asks to confirm a change over the limit, then keeps the required reason', async () => {
    const jump = await enter({ currency: 'SYP', receive: '165' });
    expect(jump.statusCode).toBe(409);
    expect(errorOf(jump)).toMatchObject({
      code: 'large_change',
      changePct: '13.40',
      confirmPct: '10',
    });
    const noReason = await enter({ currency: 'SYP', receive: '165', confirmLargeChange: true });
    expect(noReason.statusCode).toBe(400);
    expect(reasonOf(noReason)).toBe('reason_required');
    const kept = await entered({
      currency: 'SYP',
      receive: '165',
      confirmLargeChange: true,
      reason: 'قفزة في السوق',
    });
    expect(kept).toMatchObject({ changePct: '13.40', reason: 'قفزة في السوق' });
  });

  it('takes a time later in the branch day as next, and refuses a past time or another day', async () => {
    const later = new Date(START.getTime() + 2 * HOUR).toISOString();
    const rate = await entered({ currency: 'SYP', receive: '166', effectiveAt: later });
    expect(rate.effectiveAt).toBe(later);
    const body = await now();
    expect(body.next.map((r) => r.id)).toEqual([rate.id]);
    expect(tileOf(body, 'SYP')?.current?.receive).toBe('165');
    const past = await enter({
      currency: 'SYP',
      receive: '166',
      effectiveAt: new Date(START.getTime() - HOUR).toISOString(),
    });
    expect(past.statusCode).toBe(400);
    expect(reasonOf(past)).toBe('not_today');
    // 00:30 tomorrow in the branch's zone.
    const tomorrow = await enter({
      currency: 'SYP',
      receive: '166',
      effectiveAt: new Date(DAY_END.getTime() + HOUR / 2).toISOString(),
    });
    expect(tomorrow.statusCode).toBe(400);
    expect(reasonOf(tomorrow)).toBe('not_today');
  });

  it('refuses the base currency, and a branch scope without its branch', async () => {
    const base = await enter({ currency: 'USD', receive: '1' });
    expect(base.statusCode).toBe(400);
    expect(reasonOf(base)).toBe('base_currency');
    const noBranch = await enter({ currency: 'TRY', receive: '41.27', scope: 'branch' });
    expect(noBranch.statusCode).toBe(400);
    expect(reasonOf(noBranch)).toBe('branch_scope');
  });

  it('is billing.rates.manage: the accountant enters, reception and a support session do not', async () => {
    expect((await enter({ currency: 'TRY', receive: '41.27' }, desk.cookie)).statusCode).toBe(403);
    expect((await enter({ currency: 'TRY', receive: '41.27' }, doctor.cookie)).statusCode).toBe(
      403,
    );
    const support = await supportTabOn(world, clinic);
    expect((await enter({ currency: 'TRY', receive: '41.27' }, support.tab)).statusCode).toBe(403);
    const tr = await entered({ currency: 'TRY', receive: '41.27' }, accountant.cookie);
    expect(tr.changePct).toBeNull();
    // A support session reads the history.
    const history = await get(world.app, '/billing/rates?currency=TRY&scope=clinic', support.tab);
    expect(history.statusCode).toBe(200);
  });
});

describe('branch override and its end', () => {
  it('puts a branch rate over the clinic’s there only, then ends it with an appended row', async () => {
    const clinicTr = tileOf(await now(), 'TRY')?.current;
    const branchTr = await entered({
      currency: 'TRY',
      receive: '42',
      scope: 'branch',
      branchId: second,
    });
    expect(branchTr).toMatchObject({ scope: 'branch', branchId: second, changePct: null });
    const there = tileOf(await now(second), 'TRY');
    expect(there?.current?.id).toBe(branchTr.id);
    expect(there?.clinicRate?.id).toBe(clinicTr?.id);
    expect(tileOf(await now(), 'TRY')?.current?.id).toBe(clinicTr?.id);

    const end = await entered({
      currency: 'TRY',
      scope: 'branch',
      branchId: second,
      endsBranchOverride: true,
    });
    expect(end).toMatchObject({ endsBranchOverride: true, receive: null, give: null });
    const back = tileOf(await now(second), 'TRY');
    expect(back?.current?.id).toBe(clinicTr?.id);
    expect(back?.clinicRate).toBeNull();
    const again = await enter({
      currency: 'TRY',
      scope: 'branch',
      branchId: second,
      endsBranchOverride: true,
    });
    expect(again.statusCode).toBe(409);
    expect(errorOf(again).code).toBe('no_branch_override');
  });

  it('guards a first branch rate against the clinic’s rate in force', async () => {
    const res = await enter({
      currency: 'TRY',
      receive: '4127',
      scope: 'branch',
      branchId: second,
    });
    expect(res.statusCode).toBe(400);
    expect(reasonOf(res)).toBe('old_pound');
  });

  it('refuses a branch rate to a member without billing.rates.manage in that branch', async () => {
    // The accountant holds the key in the main branch only (review A-06-03, finding 2).
    const res = await enter(
      { currency: 'TRY', receive: '41.3', scope: 'branch', branchId: second },
      accountant.cookie,
    );
    expect(res.statusCode).toBe(403);
    expect(errorOf(res).code).toBe('branch_not_held');
    const history = await get(
      world.app,
      `/billing/rates?currency=TRY&scope=branch&branchId=${second}`,
      accountant.cookie,
    );
    expect(history.statusCode).toBe(403);
    expect(errorOf(history).code).toBe('branch_not_held');
  });

  it('refuses a currency the branch has turned off', async () => {
    const settings = await get(world.app, '/billing/settings', owner);
    const version = settings.json<{ version: number }>().version;
    const off = await put(
      world.app,
      '/billing/settings',
      { expectVersion: version, branches: [{ branchId: second, enabled: ['SYP', 'USD'] }] },
      owner,
    );
    expect(off.statusCode).toBe(200);
    const res = await enter({
      currency: 'TRY',
      receive: '41.3',
      scope: 'branch',
      branchId: second,
    });
    expect(res.statusCode).toBe(400);
    expect(reasonOf(res)).toBe('currency_off');
    expect((await now(second)).rates.map((r) => r.currency)).toEqual(['SYP']);
  });
});

describe('GET /billing/rates (history)', () => {
  it('lists a scope newest first with each change, the total, the rate in force and pages', async () => {
    const res = await get(world.app, '/billing/rates?currency=SYP&scope=clinic&limit=2', owner);
    expect(res.statusCode).toBe(200);
    const page = RateHistory.parse(res.json());
    expect(page.total).toBe(4);
    expect(page.items.map((r) => r.receive)).toEqual(['166', '165']);
    expect(page.items[1]?.changePct).toBe('13.40');
    expect(page.current?.receive).toBe('165');
    expect(page.nextCursor).toEqual(expect.any(String));
    const rest = await get(
      world.app,
      `/billing/rates?currency=SYP&scope=clinic&limit=2&cursor=${page.nextCursor ?? ''}`,
      owner,
    );
    const second = RateHistory.parse(rest.json());
    expect(second.items.map((r) => r.receive)).toEqual(['145.5', '145.25']);
    expect(second.nextCursor).toBeNull();
  });

  it('lists a branch scope, and is billing.rates.manage', async () => {
    const res = await get(
      world.app,
      `/billing/rates?currency=TRY&scope=branch&branchId=${second}`,
      owner,
    );
    const page = RateHistory.parse(res.json());
    expect(page.items.map((r) => r.endsBranchOverride)).toEqual([true, false]);
    expect(page.current).toBeNull();
    expect(
      (await get(world.app, '/billing/rates?currency=TRY&scope=clinic', desk.cookie)).statusCode,
    ).toBe(403);
    expect(
      (await get(world.app, '/billing/rates?currency=TRY&scope=clinic', accountant.cookie))
        .statusCode,
    ).toBe(200);
  });
});

describe('signal and audit', () => {
  it('signals billing.rates on each branch a clinic rate reaches, and audits codes only', async () => {
    const outbox = outboxCursor(clinic.clinicId);
    await outbox.fresh();
    const rate = await entered({ currency: 'SYP', receive: '166.5' });
    const fresh = await outbox.fresh();
    const channels = fresh.map((s) => s.channel).sort();
    expect(channels).toEqual(
      [
        staffChannel(clinic.clinicId, clinic.branchId),
        staffChannel(clinic.clinicId, second),
      ].sort(),
    );
    for (const s of fresh) {
      expect(BillingRatesSignal.parse(s.payload).kind).toBe('billing.rates');
    }
    const rows = (await tenantAuditRows(clinic.clinicId)).filter(
      (r) => r.event === 'billing.rate_entered',
    );
    const last = rows.at(-1);
    expect(last?.targetId).toBe(rate.id);
    expect(last?.data).toEqual({
      currency: 'SYP',
      scope: 'clinic',
      split: false,
      largeChange: false,
      endsBranchOverride: false,
    });
    const text = JSON.stringify(rows.map((r) => r.data));
    expect(text).not.toContain('166.5');
    expect(text).not.toContain('قفزة');
  });
});
