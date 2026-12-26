// Spec A-06 criterion 20 (audit BIL-1, correctness review): a payment given back in parts during one
// outage, after the rate moved. Each part uses its share of what was paid, so the parts add up to
// the whole: the invoice owes again what was handed over, the drawer gives exactly that, and what
// the rates' move costs or keeps is the refunds' exchange difference. More than was paid in the
// currency is refused however little it is worth now.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { issued, paid, payOf, setKey } from '../billing/payments-support.ts';
import { figures, reportOf } from '../reports/reports-support.ts';
import { post } from '../scheduling/support.ts';
import {
  type CashWorld,
  cashWorld,
  type Desk,
  deskFor,
  invoiceRow,
  movementsOf,
  oneFrom,
  receiptLinesOf,
  receiptRow,
  refundCmd,
} from './billing-support.ts';
import { snapshot } from './support.ts';

let w: CashWorld;
let owner: Desk;
let second: Desk;
let number = 0;
/** Invoices paid and not yet given back. */
const visits: string[] = [];

beforeAll(async () => {
  w = await cashWorld(2026_12_268);
  owner = await deskFor(w, w.owner);
  // Another desk, whose receptionist may refund too.
  const member = await w.day.member('receptionist');
  await setKey(w, member, 'billing.refund', true);
  second = await deskFor(w, member.cookie);
  // All paid at 130, before any rate moves.
  for (const time of ['09:00', '09:20', '09:40', '10:00', '10:20']) await visitPaid(time);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

/** A visit of 1,500.00 SYP paid online in SYP: 11.54 USD at 130 a dollar. */
async function visitPaid(time: string) {
  const { invoice } = await issued(w, time, [{ serviceId: w.services.visit }]);
  const tenders = [{ currency: 'SYP', amount: '150000' }];
  paid(await payOf(w, { invoiceIds: [invoice.id], tenders }));
  visits.push(invoice.id);
}

const nextVisit = (): string => {
  const id = visits.shift();
  if (id === undefined) throw new Error('no visit left');
  return id;
};

/** The clinic's rate moves, and both desks take a new snapshot before the next outage. */
async function rateMoves(receive: string, give: string) {
  const rate = { currency: 'SYP', scope: 'clinic', receive, give };
  const large = { confirmLargeChange: true, reason: 'قفزة في السوق' };
  const res = await post(w.day.world.app, '/billing/rates', { ...rate, ...large }, w.owner);
  expect(res.statusCode).toBe(201);
  for (const desk of [owner, second]) desk.snap = await snapshot(w.day, desk.cookie);
}

/** `amount` SYP handed back offline at `desk`, naming the invoice as the device does. */
function handBack(desk: Desk, invoiceId: string, amount: string) {
  number += 1;
  const lines = [{ currency: 'SYP', amount }];
  return oneFrom(
    w,
    desk,
    refundCmd(
      w,
      {
        invoiceRef: invoiceId,
        refundLines: lines,
        sessionId: desk.session.id,
        provisionalNumber: number,
      },
      desk.snap,
    ),
  );
}

/** What one refund wrote: the drawer's movement, the base it used, its exchange difference. */
async function written(receiptId: string) {
  const movements = await movementsOf(receiptId);
  const lines = await receiptLinesOf(receiptId);
  const row = await receiptRow(receiptId);
  const worth = lines.reduce((s, l) => s + l.baseEquivalentMinor, 0n);
  const exchange = row.exchangeBaseMinor ?? 0n;
  expect(row.roundingBaseMinor).toBeNull();
  return {
    drawer: movements.map((m) => [m.currency, m.amountMinor]),
    used: worth + exchange,
    exchange,
  };
}

const reports = async () => {
  const who = { app: w.day.world.app, cookie: w.owner };
  const today = { period: 'today', currency: 'USD' };
  const { reconciliation } = await reportOf(who, 'revenue', today);
  expect(reconciliation).toMatchObject({ difference: { minor: '0' }, ok: true });
  const { rateGain = '0' } = figures(await reportOf(who, 'rounding', today));
  return BigInt(rateGain);
};

/** The parts given back in turn at the two desks; the invoice owes each again, to the whole. */
async function inParts(parts: readonly string[]) {
  const invoiceId = nextVisit();
  const before = await reports();
  let left = 150_000n;
  let used = 0n;
  let exchange = 0n;
  for (const [i, amount] of parts.entries()) {
    const r = await handBack(i % 2 === 0 ? owner : second, invoiceId, amount);
    expect([amount, r.outcome, r.conflict?.code ?? null]).toEqual([amount, 'applied', null]);
    left -= BigInt(amount);
    const row = await invoiceRow(invoiceId);
    expect(row.paidMinor).toBe(left);
    expect(row.state).toBe(left === 0n ? 'issued' : 'partly_paid');
    const made = await written(r.created?.receiptId ?? '');
    expect(made.drawer).toEqual([['SYP', -BigInt(amount)]]);
    used += made.used;
    exchange += made.exchange;
  }
  expect(left).toBe(0n);
  expect(used).toBe(1_154n);
  expect((await reports()) - before).toBe(exchange);
  // Nothing is left for one more.
  const again = await handBack(owner, invoiceId, '10000');
  expect(again.conflict?.code).toBe('refund_exceeds_paid');
  return exchange;
}

describe('a payment given back in parts after the pound rose', () => {
  it('takes two and three parts, and each costs its share of the move', async () => {
    await rateMoves('66', '64');
    // 1,500.00 at 64 is 23.44 USD for the 11.54 paid.
    expect(await inParts(['75000', '75000'])).toBe(1_154n - 2n * 1_172n);
    expect(await inParts(['50000', '60000', '40000'])).toBe(1_154n - 781n - 938n - 625n);
  });
});

describe('a payment given back in parts after the pound fell', () => {
  it('takes two and three parts, and each keeps its share of the move', async () => {
    await rateMoves('260', '256');
    // 1,500.00 at 256 is 5.86 USD of the 11.54 paid.
    expect(await inParts(['75000', '75000'])).toBe(1_154n - 2n * 293n);
    expect(await inParts(['50000', '60000', '40000'])).toBe(1_154n - 195n - 234n - 156n);
  });

  it('refuses the second of two refunds of 1,400.00 on the 1,500.00 paid', async () => {
    const invoiceId = nextVisit();
    const first = await handBack(owner, invoiceId, '140000');
    expect(first.outcome).toBe('applied');
    expect((await invoiceRow(invoiceId)).paidMinor).toBe(10_000n);
    const again = await handBack(second, invoiceId, '140000');
    expect(again.outcome).toBe('conflict');
    expect(again.conflict?.code).toBe('refund_exceeds_paid');
    expect((await invoiceRow(invoiceId)).paidMinor).toBe(10_000n);
    expect((await handBack(second, invoiceId, '10000')).outcome).toBe('applied');
    expect(await invoiceRow(invoiceId)).toMatchObject({ state: 'issued', paidMinor: 0n });
  });
});
