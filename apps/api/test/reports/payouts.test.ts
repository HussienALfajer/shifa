// Paying a doctor's approved month (spec A-12 criteria 20–22, 49; slice A-12-03): 44.00 USD due to
// doctor A, paid by the accountant from their drawer (100 USD, 5,000 SYP and 1,000 TRY in it) and
// outside it, at the give rates (SYP 128 and TRY 39.5 per USD; notes of 10 SYP and 5 TRY). The cases
// run in order: each stands on what the one before paid.
import { randomUUID } from 'node:crypto';
import { MySession, SessionDay } from '@shifa/contracts';
import { cashMovement, doctorPayout, exchangeRate } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditOf } from '../billing/credit-support.ts';
import {
  openSession,
  type PaymentWorld,
  paymentWorld,
  ratesNowOf,
} from '../billing/payments-support.ts';
import { DAY, type Member } from '../queue/support.ts';
import { get } from '../scheduling/support.ts';
import { figures, homeOf, reportOf, rewritten } from './reports-support.ts';
import {
  approve,
  headOf,
  joinedIn,
  LAST,
  mineOf,
  PREV,
  payDoctor,
  previewed,
  previewPayout,
  refused,
  reversePayout,
  ruled,
  statement,
  statementOf,
  usd,
  worked,
} from './statements-support.ts';

const money = (currency: string, minor: string) => ({ currency, minor });
const db = () => superuserDb(workerDatabaseName());

let w: PaymentWorld;
let a: Member;
let drawer: string;
/** The give rates in force. */
let rates: Record<string, string>;

beforeAll(async () => {
  w = await paymentWorld(2027_12_09);
  a = w.doctor;
  drawer = (await openSession(w, w.accountant)).id;
  for (const m of [a, w.otherDoctor]) await joinedIn(m, PREV);
  await ruled(w, a, { from: `${PREV}-01`, pct: '40' });
  const { implant } = w.services;
  await worked(w, '09:00', {
    doctor: a,
    lines: [{ serviceId: implant, quantity: 2 }],
    paid: [{ on: `${PREV}-04`, currency: 'USD', amount: '10000' }],
  });
  await worked(w, '09:10', {
    doctor: a,
    lines: [{ serviceId: implant }],
    paid: [{ on: `${PREV}-09`, currency: 'USD', amount: '1000' }],
  });
  const now = await ratesNowOf(w);
  rates = Object.fromEntries(
    now.rates.flatMap((r) => (r.current ? [[r.currency, r.current.id]] : [])),
  );
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const outside = { source: 'outside', note: 'حوالة' };
const fromDrawer = { source: 'drawer', currency: 'USD', rateId: null };
const app = () => w.day.world.app;
const drawerNow = async () => {
  const res = await get(app(), `/billing/sessions?branchId=${w.branchId}&date=${DAY}`, w.owner);
  const session = SessionDay.parse(res.json()).sessions.find((s) => s.id === drawer);
  const c = session?.perCurrency.find((x) => x.currency === 'USD');
  return [c?.doctorPayouts.minor, c?.expected?.minor];
};
const moved = async () =>
  (
    await db()
      .select()
      .from(cashMovement)
      .where(and(eq(cashMovement.sessionId, drawer), eq(cashMovement.kind, 'doctor_payout')))
      .orderBy(asc(cashMovement.createdAt), asc(cashMovement.id))
  ).map((m) => m.amountMinor);

describe('the preview', () => {
  it('nothing is paid before the approval', async () => {
    const all = { source: 'outside', currency: 'USD', all: true };
    expect(refused(await previewPayout(w, a, PREV, all))).toMatchObject({
      status: 409,
      code: 'not_approved',
    });
    statement(await approve(w, a, PREV, '4400'));
  });

  it('all that is left, in each currency, rounded to its notes', async () => {
    const all = async (currency: string) =>
      previewed(await previewPayout(w, a, PREV, { source: 'outside', currency, all: true }));
    expect(await all('USD')).toEqual({
      source: 'outside',
      currency: 'USD',
      rateId: null,
      rate: '1',
      rounded: usd('4400'),
      baseEquivalent: usd('4400'),
      fraction: usd('0'),
      closes: true,
      drawerHolds: null,
      version: 1,
    });
    // 44 × 128 = 5,632 SYP → 5,630 = 43.98 USD; two cents stay with the clinic.
    expect(await all('SYP')).toMatchObject({
      rateId: rates['SYP'],
      rate: '128',
      rounded: money('SYP', '563000'),
      baseEquivalent: usd('4398'),
      fraction: usd('2'),
      closes: true,
    });
    // 44 × 39.5 = 1,738 TRY → 1,740 = 44.05 USD; the clinic adds five cents.
    expect(await all('TRY')).toMatchObject({
      rate: '39.5',
      rounded: money('TRY', '174000'),
      baseEquivalent: usd('4405'),
      fraction: usd('-5'),
      closes: true,
    });
  });

  it('a part of it, and what the drawer cannot pay', async () => {
    const ask = (body: Record<string, unknown>, cookie?: string) =>
      previewPayout(w, a, PREV, body, cookie);
    // 1,234.56 SYP → 1,230 = 9.61 USD
    expect(
      previewed(await ask({ source: 'outside', currency: 'SYP', amount: '123456' })),
    ).toMatchObject({
      rounded: money('SYP', '123000'),
      baseEquivalent: usd('961'),
      fraction: usd('0'),
      closes: false,
    });
    expect(
      previewed(await ask({ source: 'drawer', currency: 'USD', all: true })).drawerHolds,
    ).toEqual(usd('10000'));
    expect(refused(await ask({ source: 'drawer', currency: 'SYP', all: true }))).toMatchObject({
      status: 409,
      code: 'drawer_short',
      holds: money('SYP', '500000'),
    });
    expect(
      refused(await ask({ source: 'outside', currency: 'USD', amount: '4401' })),
    ).toMatchObject({ status: 409, code: 'above_remaining' });
    // 3 SYP: less than any note.
    const less = await ask({ source: 'outside', currency: 'SYP', amount: '300' });
    expect(less.statusCode).toBe(400);
    expect(refused(less)['details']).toMatchObject([{ path: 'body.amount', reason: 'cash_unit' }]);
    // The owner has no drawer.
    expect(refused(await ask({ source: 'drawer', currency: 'USD', all: true }, w.owner)).code).toBe(
      'no_open_session',
    );
    // Asking pays nothing.
    expect(await statementOf(w, a, PREV)).toMatchObject({ version: 1, payouts: [] });
  });
});

describe('paying', () => {
  it('from the drawer: the money leaves it, and its expected cash', async () => {
    const [, before] = await drawerNow();
    const commandId = randomUUID();
    const body = { commandId, expectVersion: 1, ...fromDrawer, amount: '1000' };
    const s = statement(await payDoctor(w, a, PREV, body), 201);
    expect(s).toMatchObject({
      state: 'partly_paid',
      paid: usd('1000'),
      remaining: usd('3400'),
      version: 2,
    });
    expect(s.payouts).toMatchObject([
      {
        source: 'drawer',
        sessionId: drawer,
        amount: usd('1000'),
        rate: '1',
        baseEquivalent: usd('1000'),
        note: null,
        reverses: null,
        reversedBy: null,
      },
    ]);
    expect(await moved()).toEqual([-1000n]);
    expect(await drawerNow()).toEqual(['1000', String(Number(before) - 1000)]);
    // The cashier sees it among the drawer's movements.
    const mine = MySession.parse(
      (
        await get(app(), `/billing/sessions/mine?branchId=${w.branchId}`, w.accountant.cookie)
      ).json(),
    );
    expect(mine.movements.map((m) => m.kind)).toContain('doctor_payout');
    // The same command again pays nothing more.
    expect(statement(await payDoctor(w, a, PREV, body), 201)).toEqual(s);
    // For another amount it is another payment.
    expect(refused(await payDoctor(w, a, PREV, { ...body, amount: '1100' })).code).toBe(
      'command_id_taken',
    );
    expect(await moved()).toEqual([-1000n]);
    const [row] = await auditOf(w.day.clinic.clinicId, 'commission.payout_made');
    expect(row?.data).toEqual({
      memberId: a.membershipId,
      month: PREV,
      source: 'drawer',
      currency: 'USD',
    });
    expect((await mineOf(w, a)).items[0]).toMatchObject({ state: 'partly_paid' });
  });

  it('refuses what is not what the payer read', async () => {
    const pay = (body: Record<string, unknown>) =>
      payDoctor(w, a, PREV, {
        expectVersion: 2,
        ...outside,
        currency: 'USD',
        rateId: null,
        ...body,
      });
    expect(refused(await pay({ expectVersion: 1, amount: '3400' }))).toMatchObject({
      status: 409,
      code: 'stale',
      statement: { version: 2 },
    });
    expect(
      refused(await pay({ currency: 'SYP', rateId: randomUUID(), amount: '100000' })),
    ).toMatchObject({
      status: 409,
      code: 'rate_changed',
      payoutPreview: { rateId: rates['SYP'], rounded: money('SYP', '100000') },
    });
    const broken = await pay({ currency: 'SYP', rateId: rates['SYP'], amount: '100500' });
    expect(broken.statusCode).toBe(400);
    expect(refused(broken)['details']).toMatchObject([
      { path: 'body.amount', reason: 'cash_unit' },
    ]);
    expect(refused(await pay({ amount: '3401' })).code).toBe('above_remaining');
    expect((await pay({ amount: '3400', note: undefined })).statusCode).toBe(400);
    expect((await payDoctor(w, a, PREV, {}, w.desk.cookie)).statusCode).toBe(403);
  });

  it('two at once pay once', async () => {
    const all = await Promise.all(
      [1, 2].map(() =>
        payDoctor(w, a, PREV, {
          expectVersion: 2,
          ...outside,
          currency: 'USD',
          rateId: null,
          amount: '3400',
        }),
      ),
    );
    expect(all.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const lost = all.find((r) => r.statusCode === 409);
    expect(lost && refused(lost).code).toBe('stale');
    expect(await statementOf(w, a, PREV)).toMatchObject({
      state: 'paid',
      remaining: usd('0'),
      version: 3,
      allowed: ['reverse', 'show_live'],
    });
    // Outside the drawer moves nothing in it.
    expect(await moved()).toEqual([-1000n]);
  });
});

describe('reversing', () => {
  it('puts the money back, once, by an opposite payment', async () => {
    const [first, second] = (await statementOf(w, a, PREV)).payouts ?? [];
    const all = await Promise.all([1, 2].map(() => reversePayout(w, first?.id ?? '')));
    expect(all.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const lost = all.find((r) => r.statusCode === 409);
    expect(lost && refused(lost).code).toBe('already_reversed');
    const s = await statementOf(w, a, PREV);
    expect(s).toMatchObject({ state: 'partly_paid', paid: usd('3400'), remaining: usd('1000') });
    const back = s.payouts?.at(-1);
    expect(back).toMatchObject({
      source: 'drawer',
      amount: usd('-1000'),
      baseEquivalent: usd('-1000'),
      reverses: first?.id,
      note: 'دفعت مرتين',
    });
    expect(s.payouts?.[0]?.reversedBy).toBe(back?.id);
    expect(await moved()).toEqual([-1000n, 1000n]);
    expect((await drawerNow())[0]).toBe('0');
    // What undoes a payment is not undone itself.
    expect(refused(await reversePayout(w, back?.id ?? '')).code).toBe('already_reversed');
    expect((await reversePayout(w, randomUUID())).statusCode).toBe(404);
    // A payment outside needs no drawer: the owner undoes it.
    const undone = statement(await reversePayout(w, second?.id ?? '', {}, w.owner), 201);
    expect(undone).toMatchObject({ state: 'approved', paid: usd('0'), remaining: usd('4400') });
  });

  it('a payment in another currency closes the month with what its notes cannot make', async () => {
    const paid = statement(
      await payDoctor(w, a, PREV, {
        expectVersion: 5,
        ...outside,
        currency: 'SYP',
        rateId: rates['SYP'],
        amount: '563000',
      }),
      201,
    );
    expect(paid).toMatchObject({ state: 'paid', paid: usd('4398'), remaining: usd('0') });
    const last = paid.payouts?.at(-1);
    expect(last).toMatchObject({ amount: money('SYP', '563000'), rate: '128', fraction: usd('2') });
    // The report of roundings names the two cents.
    const who = { app: app(), cookie: w.owner };
    const rounding = await reportOf(who, 'rounding', { period: 'today', currency: 'USD' });
    expect(figures(rounding)['rounding']).toBe('2');
    // The revenue report says what was paid to doctors, beside what was collected.
    const revenue = await reportOf(who, 'revenue', { period: 'today', currency: 'USD' });
    expect(revenue.doctorPayouts).toEqual(usd('4398'));
    // Undone, the two cents come back too.
    const undone = statement(await reversePayout(w, last?.id ?? ''), 201);
    expect(undone.remaining).toEqual(usd('4400'));
    const after = await reportOf(who, 'rounding', { period: 'today', currency: 'USD' });
    expect(figures(after)['rounding']).toBe('0');
  });

  it('every payment stays, whatever undid it', async () => {
    const rows = await db()
      .select()
      .from(doctorPayout)
      .where(eq(doctorPayout.tenantId, w.day.clinic.clinicId));
    expect(rows).toHaveLength(6);
    expect(rows.reduce((n, r) => n + r.baseEquivalentMinor + r.fractionMinor, 0n)).toBe(0n);
  });
});

describe('without a rate today', () => {
  it('says which currency has none', async () => {
    await rewritten((tx) =>
      tx
        .delete(exchangeRate)
        .where(
          and(eq(exchangeRate.tenantId, w.day.clinic.clinicId), eq(exchangeRate.currency, 'TRY')),
        ),
    );
    const body = { source: 'outside', currency: 'TRY', all: true };
    expect(refused(await previewPayout(w, a, PREV, body))).toMatchObject({
      status: 409,
      code: 'no_rate_today',
      currency: 'TRY',
    });
  });

  it('a report in that currency names what was paid outside its total', async () => {
    const pay = { expectVersion: 7, ...outside, currency: 'USD', rateId: null, amount: '4400' };
    statement(await payDoctor(w, a, PREV, pay), 201);
    const revenue = await reportOf({ app: app(), cookie: w.owner }, 'revenue', {
      period: 'today',
      currency: 'TRY',
    });
    expect(revenue.doctorPayouts).toEqual(money('TRY', '0'));
    expect(revenue.unconverted.find((u) => u.figure === 'doctorPayouts')).toMatchObject({
      amount: usd('4400'),
    });
  });
});

describe('a month with nothing of its own', () => {
  it('waits when something changed behind the approved one', async () => {
    const waiting = async () => (await homeOf({ app: app(), cookie: w.owner })).statements?.waiting;
    expect(await waiting()).toBe(0);
    await worked(w, '10:00', {
      doctor: a,
      lines: [{ serviceId: w.services.implant }],
      paid: [{ on: `${PREV}-20`, currency: 'USD', amount: '1000' }],
    });
    expect(await waiting()).toBe(1);
    expect(await headOf(w, a, LAST)).toMatchObject({ state: 'ready', share: usd('400') });
  });
});
