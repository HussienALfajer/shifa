// What a reduction does to the reports and the doctors' statements (spec B-02b criteria 14, 21, 22;
// slice B-02-07), worked out by hand in the base USD: a crown of zirconia is 150.00, one of metal
// 60.00, an implant 50.00. The month the invoice was issued and paid in never changes. The cases run
// in order: each stands on what the one before wrote.
import type { DentalPlan, Invoice } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { issueOf, parsed, putOf } from '../billing/invoices-support.ts';
import { openSession } from '../billing/payments-support.ts';
import {
  agreed,
  atWork,
  type ChargeWorld,
  chargeWorld,
  onlyInvoice,
  payIn,
  planOfWork,
  previewStop,
  scheduleOf,
  stopCharged,
} from '../dental-plans/charge-support.ts';
import {
  type Asked,
  allRows,
  cellText,
  figures,
  issuedOn,
  receivedOn,
  reportOf,
  sumOf,
  table,
} from './reports-support.ts';
import {
  approve,
  joinedIn,
  LAST,
  linesOf,
  NOW,
  PREV,
  ruled,
  statement,
  statementOf,
  usd,
} from './statements-support.ts';

const ZIRCONIA = ['crown', 16, 'crown_zirconia'] as const;
const METAL = ['crown', 26, 'crown_metal'] as const;
const last = (n: number) => `${LAST}-${String(n).padStart(2, '0')}`;

let w: ChargeWorld;
let who: Asked;
let one: { plan: DentalPlan; patientId: string; inv: Invoice };

/** Both crowns agreed on: 210.00. */
async function bothAgreed() {
  const { plan, patientId, records } = await planOfWork(w, [ZIRCONIA, METAL]);
  const ids = plan.items.map((i) => i.id);
  const [inv] = await agreed(w, plan, ids, [scheduleOf('USD', '21000')]);
  if (!inv) throw new Error('no invoice');
  return { plan, patientId, records, inv };
}
/** The treatment `i` of the plan taken off its invoice; what is left over becomes credit. */
async function takenOff(plan: DentalPlan, i: number, excessAs: 'credit' | null) {
  const id = plan.items[i]?.id ?? '';
  await stopCharged(w, plan.id, await previewStop(w, plan.id, [id]), { itemIds: [id], excessAs });
}
const month = (period: 'last_month' | 'month', groupBy = 'service') =>
  reportOf(who, 'revenue', { period, currency: 'USD', groupBy });
const pick = (
  rows: Record<string, Record<string, string>>,
  key: string,
  ...columns: readonly string[]
) => columns.map((c) => rows[key]?.[c]);

let before: Awaited<ReturnType<typeof month>>;

beforeAll(async () => {
  w = await chargeWorld(2030_04_07);
  who = { app: w.world.app, cookie: w.owner };
  await openSession(w.money, w.accountant);
  for (const m of [w.dentist, w.other]) await joinedIn(m, PREV);
  await ruled(w.money, w.dentist, { from: `${PREV}-01`, pct: '40' });
  await ruled(w.money, w.other, { from: `${PREV}-01`, pct: '30' });
  // Issued and paid 100.00 in the last month: all of it is on the first crown.
  const { records, ...rest } = await bothAgreed();
  one = rest;
  const receipt = await payIn(w, one.inv.id, 'USD', '10000');
  await issuedOn(one.inv.id, last(5));
  await receivedOn(receipt, last(6));
  // Another dentist does the crown of metal: what is collected on it from now on counts for them.
  const work = await atWork(w, one.patientId, w.other);
  await work.done(records[1] ?? '', 26);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

describe('a treatment stopped after its month was approved', () => {
  it('was collected for the dentist of the plan', async () => {
    before = await month('last_month');
    expect(figures(before)).toMatchObject({ issued: '21000', collected: '10000' });
    const s = await statementOf(w.money, w.dentist, LAST);
    expect(linesOf(s)).toEqual([[last(6), '10000', '0', '40', '4000']]);
    statement(await approve(w.money, w.dentist, LAST, '4000'));
  });

  it('leaves the last month as it was, and lowers this one', async () => {
    // 60.00 stay due and 100.00 are paid: 40.00 to the credit, 60.00 to the other crown.
    await takenOff(one.plan, 0, 'credit');
    const again = await month('last_month');
    expect([again.figures, again.groups, again.reconciliation]).toEqual([
      before.figures,
      before.groups,
      before.reconciliation,
    ]);
    const now = await month('month');
    expect(figures(now)).toMatchObject({ issued: '-15000', collected: '-4000', discounts: '0' });
    expect(now.reconciliation).toMatchObject({ difference: { minor: '0' }, ok: true });
    const services = table(now);
    const { crown_zirconia: zirconia, crown_metal: metal } = w.service;
    expect(pick(services, zirconia, 'issued', 'collected')).toEqual(['-15000', '-10000']);
    expect(pick(services, metal, 'issued', 'collected')).toEqual(['0', '6000']);
    const doctors = table(await month('month', 'doctor'));
    const { dentist, other } = w;
    expect(pick(doctors, dentist.membershipId, 'issued', 'collected')).toEqual([
      ...['-15000', '-10000'],
    ]);
    expect(pick(doctors, other.membershipId, 'issued', 'collected')).toEqual(['0', '6000']);
  });

  it('every figure is still its rows', async () => {
    for (const rowsKey of ['issued', 'collected']) {
      const query = { period: 'month', currency: 'USD', rowsKey };
      const rows = await allRows(who, 'revenue', query);
      expect(sumOf(rows, 'amount').toString()).toBe(cellText(rows.total));
      expect(cellText(rows.total)).toBe(figures(await month('month'))[rowsKey]);
    }
  });

  it('takes the difference from the next statement, never from the approved one', async () => {
    const approved = await statementOf(w.money, w.dentist, LAST);
    expect(approved).toMatchObject({ state: 'approved', share: usd('4000') });
    const mine = await statementOf(w.money, w.dentist, NOW);
    expect(mine.lines).toEqual([]);
    const taken = mine.adjustments.map((a) => [...[a.month, a.causeKey, a.amount.minor]]);
    expect(taken.sort()).toEqual([
      [LAST, 'reduction', '-2400'],
      [LAST, 'refund', '-1600'],
    ]);
  });

  it('gives the dentist who did the other one what moved to it', async () => {
    const theirs = await statementOf(w.money, w.other, NOW);
    expect(linesOf(theirs).map((l) => l.slice(1))).toEqual([['6000', '0', '30', '1800']]);
    expect(theirs.adjustments).toEqual([]);
  });
});

describe('what is still owed', () => {
  it('is less by the reduction', async () => {
    const { plan, inv, patientId } = await bothAgreed();
    await payIn(w, inv.id, 'USD', '5000');
    const owed = async () => figures(await reportOf(who, 'receivables', { currency: 'USD' }));
    expect((await owed())['total']).toBe('16000');
    await takenOff(plan, 1, null);
    expect((await owed())['total']).toBe('10000');
    const rows = await allRows(who, 'receivables', {
      ...{ currency: 'USD', rowsKey: `total:${patientId}:USD` },
    });
    expect(sumOf(rows, 'amount')).toBe(10000n);
  });
});

describe('the discount of an invoice with a treatment of a plan on it', () => {
  it('is all on what no plan agreed', async () => {
    const { patientId, records } = await planOfWork(w, [ZIRCONIA]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 16);
    const draft = await onlyInvoice(w, work.visitId);
    const [line] = draft.lines;
    const { implant } = w.money.services;
    const lines = [
      { id: line?.id, serviceId: line?.serviceId, quantity: 1 },
      { serviceId: implant, quantity: 1 },
    ];
    const discount = { kind: 'percent', value: '10' };
    const put = parsed(await putOf(w.money, draft, { lines, discount }));
    const inv = parsed(await issueOf(w.money, put));
    expect(inv.totals.total).toEqual(usd('19500'));
    const day = `${PREV}-05`;
    await issuedOn(inv.id, day);
    const r = await reportOf(who, 'revenue', {
      ...{ period: 'custom', from: day, to: day, currency: 'USD', groupBy: 'service' },
    });
    expect(figures(r)).toMatchObject({ issued: '19500', discounts: '500' });
    const services = table(r);
    expect(pick(services, w.service.crown_zirconia, 'issued', 'discounts')).toEqual(['15000', '0']);
    expect(pick(services, implant, 'issued', 'discounts')).toEqual(['4500', '500']);
  });
});
