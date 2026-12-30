// The statements of two dentists who share one line of an invoice (spec B-02b criteria 14, 18, 21, 22;
// slice B-02-07), worked out by hand in the base USD. A crown of 150.00 was agreed on: 60.00 of it was
// paid last month, for the plan's dentist; then another dentist did the crown and 50.00 more was paid.
// Money given back by the first receipt, and a crown taken off later, are of who it was collected for.
import type { DentalPlan, Invoice } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { refunded, refundOf } from '../billing/credit-support.ts';
import { openSession } from '../billing/payments-support.ts';
import {
  agreed,
  atWork,
  type ChargeWorld,
  chargeWorld,
  payIn,
  planOfWork,
  previewStop,
  scheduleOf,
  stopCharged,
} from '../dental-plans/charge-support.ts';
import type { Member } from '../queue/support.ts';
import { figures, issuedOn, receivedOn, reportOf } from './reports-support.ts';
import {
  adjustmentsOf,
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

let w: ChargeWorld;
let own: { plan: DentalPlan; inv: Invoice; first: string };
const last = (day: string) => `${LAST}-${day}`;
/** What each adjustment of a dentist's open month is for. */
const taken = async (m: Member) =>
  adjustmentsOf(await statementOf(w.money, m, NOW)).map(([month, cause, , amount]) => [
    ...[month, cause, amount],
  ]);
const earned = async (m: Member) =>
  linesOf(await statementOf(w.money, m, NOW)).map(([, collected, , pct, share]) => [
    ...[collected, pct, share],
  ]);

beforeAll(async () => {
  w = await chargeWorld(2030_04_12);
  await openSession(w.money, w.money.accountant);
  for (const m of [w.dentist, w.other]) await joinedIn(m, PREV);
  await ruled(w.money, w.dentist, { from: `${PREV}-01`, pct: '40' });
  await ruled(w.money, w.other, { from: `${PREV}-01`, pct: '30' });
  const { plan, patientId, records } = await planOfWork(w, [
    ['crown', 16, 'crown_zirconia'],
    ['crown', 26, 'crown_metal'],
  ]);
  const ids = plan.items.map((i) => i.id);
  const [inv] = await agreed(w, plan, ids, [scheduleOf('USD', '21000')]);
  if (!inv) throw new Error('no invoice');
  const first = await payIn(w, inv.id, 'USD', '6000');
  await issuedOn(inv.id, last('05'));
  await receivedOn(first, last('06'));
  const work = await atWork(w, patientId, w.other);
  await work.done(records[0] ?? '', 16);
  await payIn(w, inv.id, 'USD', '5000');
  own = { plan, inv, first };
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

describe('two dentists on one line', () => {
  it('each has what was collected in their time', async () => {
    const month = await statementOf(w.money, w.dentist, LAST);
    expect(linesOf(month)).toEqual([[last('06'), '6000', '0', '40', '2400']]);
    expect((await statementOf(w.money, w.other, LAST)).lines).toEqual([]);
    expect(await earned(w.other)).toEqual([['5000', '30', '1500']]);
    statement(await approve(w.money, w.dentist, LAST, '2400'));
  });

  it('what is given back by the first receipt is taken from the first alone', async () => {
    const lines = [{ currency: 'USD', amount: '2000' }];
    refunded(await refundOf(w.money, { receiptId: own.first, lines }));
    expect(await taken(w.dentist)).toEqual([[LAST, 'refund', '-800']]);
    expect(await taken(w.other)).toEqual([]);
    expect(await earned(w.other)).toEqual([['5000', '30', '1500']]);
    const approved = await statementOf(w.money, w.dentist, LAST);
    expect(approved).toMatchObject({ state: 'approved', share: usd('2400') });
  });

  it('a treatment taken off that held nothing moves nothing', async () => {
    const itemIds = [own.plan.items[1]?.id ?? ''];
    const before = await previewStop(w, own.plan.id, itemIds);
    expect(before.parts[0]?.left).toEqual(usd('6000'));
    await stopCharged(w, own.plan.id, before, { itemIds });
    expect(await taken(w.dentist)).toEqual([[LAST, 'refund', '-800']]);
    expect(await earned(w.other)).toEqual([['5000', '30', '1500']]);
    const who = { app: w.world.app, cookie: w.owner };
    const now = await reportOf(who, 'revenue', { period: 'month', currency: 'USD' });
    expect(figures(now)).toMatchObject({ issued: '-6000', collected: '3000' });
    expect(now.reconciliation).toMatchObject({ difference: { minor: '0' }, ok: true });
  });
});
