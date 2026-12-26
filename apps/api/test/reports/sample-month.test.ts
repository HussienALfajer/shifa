// A month worked out by hand (spec A-12 criteria 1–6, 8–10, 13, 14, 52; slice A-12-02): last month
// of a clinic with the base USD, invoices and payments in three currencies, a discount, a void, a
// deposit, credit used, a refund of an invoice and one of credit, change given in another currency
// and expenses. Documents are made through the API today (receive rates SYP 130, TRY 40 per USD,
// give 128 and 39.5), then moved to their days. The month's own rates are SYP 100 from its 1st and
// 120 from its 15th, TRY 30: what is reported in SYP goes by those, never by today's.
import { randomUUID } from 'node:crypto';
import { type Invoice, type Receipt } from '@shifa/contracts';
import { cashMovementPhoto } from '@shifa/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { monthSpan, shiftMonth } from '../../src/modules/reports/periods.ts';
import { depositOf, refunded, refundOf } from '../billing/credit-support.ts';
import { commandOf, voidOf } from '../billing/invoices-support.ts';
import {
  issued,
  issuedFor,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  setKey,
} from '../billing/payments-support.ts';
import { at, DAY } from '../queue/support.ts';
import { post, put } from '../scheduling/support.ts';
import {
  type Asked,
  allRows,
  cellText,
  figure,
  figures,
  issuedOn,
  type Query,
  rateFrom,
  receivedOn,
  reportOf,
  rewritten,
  spentOn,
  sumOf,
  table,
} from './reports-support.ts';

const LAST = shiftMonth(DAY.slice(0, 7), -1);
const day = (n: number) => `${LAST}-${String(n).padStart(2, '0')}`;
const MONTH: Query = { period: 'last_month' };
const USD: Query = { ...MONTH, currency: 'USD' };
const SYP: Query = { ...MONTH, currency: 'SYP' };

let w: PaymentWorld;
let who: Asked;
let categories: { paper: string; water: string };

async function expense(currency: string, amount: string, categoryId: string, date: string) {
  const res = await post(
    w.day.world.app,
    `/billing/sessions/${w.session.id}/expenses`,
    { ...commandOf(w), currency, amount, categoryId, note: 'قرطاسية' },
    w.desk.cookie,
  );
  if (res.statusCode !== 201) throw new Error(`expense: ${res.body}`);
  await spentOn(res.json<{ movement: { id: string } }>().movement.id, date);
}

async function pay(inv: Invoice, tenders: Record<string, unknown>[], change: string[] = []) {
  const res = await payOf(w, { invoiceIds: [inv.id], tenders, changeCurrencies: change });
  return paid(res).receipt;
}
const on = async (r: Receipt, date: string, time?: string) => receivedOn(r.id, date, time);

beforeAll(async () => {
  w = await paymentWorld(2027_12_01);
  const { app } = w.day.world;
  who = { app, cookie: w.owner };
  const tenantId = w.day.clinic.clinicId;
  await setKey(w, w.accountant, 'billing.refund', true);
  await openSession(w, w.accountant);
  const saved = await put(
    app,
    '/billing/settings',
    {
      expectVersion: 0,
      expenseCategories: [
        { label: 'قرطاسية', archived: false },
        { label: 'ماء', archived: false },
      ],
    },
    w.owner,
  );
  const cats = saved.json<{ expenseCategories: { id: string }[] }>().expenseCategories;
  categories = { paper: cats[0]?.id ?? '', water: cats[1]?.id ?? '' };

  const { visit, implant, cleaning } = w.services;
  // 1. Doctor A: 2 × 1,500 SYP less 10 % = 2,700 SYP; base 270,000 ÷ 130 = 2,077 cents. Paid whole.
  const a = await issued(w, '09:00', [{ serviceId: visit, quantity: 2 }], {
    discount: { kind: 'percent', value: '10' },
  });
  const paidA = await pay(a.invoice, [{ currency: 'SYP', amount: '270000' }]);
  // 2. Doctor B: 50 USD. 30 USD paid; 5 USD of credit used; 10 USD given back.
  const b = await issued(w, '09:00', [{ serviceId: implant }], { doctor: w.otherDoctor });
  const paidB = await pay(b.invoice, [{ currency: 'USD', amount: '3000' }]);
  // 3. Doctor A: 200 TRY; base 500 cents. Paid with 10 USD, 5 USD back as 640 SYP at the give rate.
  const c = await issued(w, '09:10', [{ serviceId: cleaning }]);
  const paidC = await pay(c.invoice, [{ currency: 'USD', amount: '1000' }], ['SYP']);
  expect(paidC.lines.map((l) => [l.direction, l.currency, l.amount.minor])).toEqual([
    ['in', 'USD', '1000'],
    ['out', 'SYP', '64000'],
  ]);
  // 4. Doctor A: 50 USD, voided after a while.
  const d = await issued(w, '09:20', [{ serviceId: implant }]);
  expect((await voidOf(w, d.invoice, {})).statusCode).toBe(200);
  // The second patient leaves 20 USD, uses 5 of it on their invoice, takes 3 back.
  const held = paid(
    await depositOf(w, { patientId: b.patientId, tenders: [{ currency: 'USD', amount: '2000' }] }),
  ).receipt;
  const used = paid(
    await depositOf(w, { kind: 'payment', invoiceIds: [b.invoice.id], useCredit: '500' }),
  ).receipt;
  const back = refunded(
    await refundOf(w, { invoiceId: b.invoice.id, lines: [{ currency: 'USD', amount: '1000' }] }),
  ).receipt;
  const credit = refunded(
    await refundOf(w, { patientId: b.patientId, lines: [{ currency: 'USD', amount: '300' }] }),
  ).receipt;
  // 5. The month before: 50 USD for doctor A, unpaid.
  const e = await issuedFor(w, a.patientId, [{ serviceId: implant }]);

  await issuedOn(a.invoice.id, day(5));
  await on(paidA, day(5));
  await issuedOn(b.invoice.id, day(10));
  await on(paidB, day(10));
  await issuedOn(c.invoice.id, day(20));
  await on(paidC, day(20));
  await issuedOn(d.invoice.id, day(3), '10:00', day(16));
  await on(held, day(12));
  await on(used, day(22));
  await on(back, day(25));
  await on(credit, day(26));
  await issuedOn(e.id, `${shiftMonth(LAST, -1)}-20`);
  await expense('SYP', '130000', categories.paper, day(2));
  await expense('TRY', '6000', categories.water, day(18));

  await rateFrom(tenantId, 'SYP', '90', `${shiftMonth(LAST, -1)}-10`);
  await rateFrom(tenantId, 'SYP', '100', day(1));
  await rateFrom(tenantId, 'SYP', '120', day(15));
  await rateFrom(tenantId, 'TRY', '30', day(1));
}, 240_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('«الإيراد والتحصيل» of the month', () => {
  it('in the base: issued after discounts, less the voided; collected less the refund', async () => {
    const r = await reportOf(who, 'revenue', USD);
    // Issued 2,077 + 5,000 + 500 + 5,000 − 5,000; collected 2,077 + 3,000 + 500 + 500 − 1,000;
    // the discount 30,000 SYP ÷ 130 = 231; received 2,077 + 3,000 + (1,000 − 500) + 2,000 − 1,000
    // − 300.
    expect(figures(r)).toEqual({
      issued: '7577',
      collected: '5077',
      discounts: '231',
      voided: '5000',
      received: '6277',
    });
    expect(figure(r, 'issued').previous).toEqual({ money: { currency: 'USD', minor: '5000' } });
    expect(figure(r, 'issued').changePct).toBe('51.5');
    expect(figure(r, 'collected').changePct).toBeNull();
    expect(figure(r, 'collected').own).toEqual([
      { currency: 'SYP', minor: '270000' },
      { currency: 'TRY', minor: '20000' },
      { currency: 'USD', minor: '2500' },
    ]);
    expect(figure(r, 'received').own).toEqual([
      { currency: 'SYP', minor: '206000' },
      { currency: 'USD', minor: '4700' },
    ]);
    expect(r.filters).toMatchObject({
      ...monthSpan(LAST),
      period: 'last_month',
      groupBy: 'doctor',
    });
    expect(r.comparedTo).toEqual(monthSpan(shiftMonth(LAST, -1)));
    expect(r.coverage).toEqual({ branches: 2, ofBranches: 2 });
    expect(r.unconverted).toEqual([]);
  });

  it('reconciles: received is collected and credit added, less credit used and given back', async () => {
    const usd = (minor: string) => ({ currency: 'USD', minor });
    expect((await reportOf(who, 'revenue', USD)).reconciliation).toEqual({
      received: usd('6277'),
      collected: usd('5077'),
      creditAdded: usd('2000'),
      creditUsed: usd('500'),
      creditRefunded: usd('300'),
      rounding: usd('0'),
      difference: usd('0'),
      ok: true,
    });
  });

  it('in SYP: each document at the rate of its own day, never today’s', async () => {
    const r = await reportOf(who, 'revenue', SYP);
    // Issued 2,077 × 100 + 5,000 × 100 + 500 × 120, the voided one in and out at its issue's 100;
    // collected 207,700 + 300,000 + 60,000 + 500 × 120 − 1,000 × 120; received the same with
    // 200,000 added, 60,000 used and 36,000 given back.
    expect(figures(r)).toEqual({
      issued: '767700',
      collected: '507700',
      discounts: '23077',
      voided: '500000',
      received: '611700',
    });
    // Added 2,000 × 100; used 500 × 120; given back 300 × 120.
    expect(r.reconciliation).toMatchObject({
      creditAdded: { minor: '200000' },
      creditUsed: { minor: '60000' },
      creditRefunded: { minor: '36000' },
      ok: true,
    });
    expect(figure(r, 'issued').previous).toEqual({ money: { currency: 'SYP', minor: '450000' } });
  });

  it('by doctor, service, day and branch: the groups add up to the figures', async () => {
    const byDoctor = table(await reportOf(who, 'revenue', USD));
    expect(byDoctor[w.doctor.membershipId]).toEqual({
      issued: '2577',
      collected: '2577',
      discounts: '231',
      voided: '5000',
    });
    expect(byDoctor[w.otherDoctor.membershipId]).toMatchObject({
      issued: '5000',
      collected: '2500',
    });
    const byService = table(await reportOf(who, 'revenue', { ...USD, groupBy: 'service' }));
    expect(byService[w.services.visit]).toMatchObject({ issued: '2077', collected: '2077' });
    expect(byService[w.services.implant]).toMatchObject({ issued: '5000', collected: '2500' });
    expect(byService[w.services.cleaning]).toMatchObject({ issued: '500', collected: '500' });
    const daily = await reportOf(who, 'revenue', { ...USD, groupBy: 'day' });
    expect(table(daily)[day(16)]).toMatchObject({ issued: '-5000', voided: '5000' });
    expect(table(daily)[day(25)]).toMatchObject({ collected: '-1000', received: '-1000' });
    expect(daily.series.find((p) => p.day === day(16))?.values.map(cellText)).toEqual([
      '-5000',
      '0',
    ]);
    expect(daily.series).toHaveLength(Number(monthSpan(LAST).to.slice(8)));
    const byBranch = table(await reportOf(who, 'revenue', { ...USD, groupBy: 'branch' }));
    expect(Object.keys(byBranch)).toEqual([w.branchId]);
    expect(byBranch[w.branchId]).toMatchObject({ received: '6277' });
  });

  it('one doctor alone: their lines, without what only receipts have', async () => {
    const r = await reportOf(who, 'revenue', { ...USD, memberIds: w.otherDoctor.membershipId });
    expect(figures(r)).toEqual({ issued: '5000', collected: '2500', discounts: '0', voided: '0' });
    expect(r.reconciliation).toBeNull();
  });

  it('opens the documents behind a figure and a group', async () => {
    const all = await allRows(who, 'revenue', { ...USD, rowsKey: 'collected' });
    expect(all.items.map((r) => [cellText(r.cells[3]), r.at, r.link?.kind])).toEqual(
      [
        ['2077', 5],
        ['3000', 10],
        ['500', 20],
        ['500', 22],
        ['-1000', 25],
      ].map(([minor, n]) => [minor, at(day(Number(n)), '11:00'), 'receipt']),
    );
    expect(cellText(all.total)).toBe('5077');
    const mine = await allRows(who, 'revenue', {
      ...USD,
      rowsKey: `issued:${w.doctor.membershipId}`,
    });
    expect(mine.count).toBe(4);
    expect(sumOf(mine, 'amount')).toBe(2577n);
  });
});

describe('«المصاريف» and «التقريب وفرق الصرف» of the month', () => {
  it('converts an expense at the rates of its own day', async () => {
    const usd = await reportOf(who, 'expenses', USD);
    // 1,300 SYP ÷ 100 = 13 USD; 60 TRY ÷ 30 = 2 USD.
    expect(figures(usd)).toEqual({ expenses: '1500' });
    expect(table(usd)).toEqual({
      [categories.paper]: { expenses: '1300' },
      [categories.water]: { expenses: '200' },
    });
    expect(usd.groups.map((g) => g.label)).toEqual(['قرطاسية', 'ماء']);
    // 60 TRY × 120 ÷ 30 = 240 SYP.
    expect(figures(await reportOf(who, 'expenses', SYP))).toEqual({ expenses: '154000' });
  });

  it('marks and opens the expense whose paper was photographed (criterion 13)', async () => {
    const asked = { ...USD, rowsKey: `expenses:${categories.paper}` };
    const photo = async () => {
      const [row] = (await allRows(who, 'expenses', asked)).items;
      return { id: row?.id.split(':')[0] ?? '', mark: row?.cells[3], link: row?.link };
    };
    const without = await photo();
    expect(without).toMatchObject({ mark: {}, link: null });
    await rewritten((tx) =>
      tx.insert(cashMovementPhoto).values({
        tenantId: w.day.clinic.clinicId,
        movementId: without.id,
        fileId: randomUUID(),
        attachedBy: randomUUID(),
        attachedAt: new Date(at(day(2), '13:00')),
      }),
    );
    expect(await photo()).toMatchObject({
      mark: { code: 'photo' },
      link: { kind: 'expense', id: without.id },
    });
  });

  it('counts what the give rate earned on change in another currency', async () => {
    const usd = await reportOf(who, 'rounding', USD);
    // 640 SYP ÷ 128 − 640 SYP ÷ 130 = 5 − 4.923 = 0.077 USD → 8 cents; no rounding this month.
    expect(figures(usd)).toEqual({ rounding: '0', rateGain: '8' });
    expect(table(usd)).toEqual({ SYP: { rounding: '0', rateGain: '8' } });
    // 7.6923 cents × 120 = 923.
    expect(figures(await reportOf(who, 'rounding', SYP))).toMatchObject({ rateGain: '923' });
  });
});

describe('what a later rate changes', () => {
  it('nothing: the month reads the same after a new rate today', async () => {
    const before = await reportOf(who, 'revenue', SYP);
    const res = await post(
      w.day.world.app,
      '/billing/rates',
      { currency: 'SYP', scope: 'clinic', receive: '135', give: '133' },
      w.owner,
    );
    expect(res.statusCode).toBe(201);
    const after = await reportOf(who, 'revenue', SYP);
    expect({ ...after, generatedAt: '' }).toEqual({ ...before, generatedAt: '' });
  });

  it('a document before the first rate stays in its own currency, outside every total', async () => {
    const inv = await issuedFor(
      w,
      (await issued(w, '09:30', [{ serviceId: w.services.implant }])).patientId,
      [{ serviceId: w.services.implant }],
    );
    const early = `${shiftMonth(LAST, -3)}-10`;
    await issuedOn(inv.id, early);
    const asked = { period: 'custom', from: early, to: early };
    const syp = await reportOf(who, 'revenue', { ...asked, currency: 'SYP' });
    expect(figures(syp)).toMatchObject({ issued: '0' });
    expect(syp.unconverted).toEqual([
      { figure: 'issued', amount: { currency: 'USD', minor: '5000' }, count: 1 },
    ]);
    const rows = await allRows(who, 'revenue', { ...asked, currency: 'SYP', rowsKey: 'issued' });
    expect(rows.items.map((r) => [r.cells[3], r.own])).toEqual([
      [{}, { currency: 'USD', minor: '5000' }],
    ]);
    const usd = await reportOf(who, 'revenue', { ...asked, currency: 'USD' });
    expect(figures(usd)).toMatchObject({ issued: '5000' });
    expect(usd.unconverted).toEqual([]);
  });
});
