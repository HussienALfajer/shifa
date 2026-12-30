// Spec B-02b criteria 18, 19, 21 and its edge case «stop and pay» (slice B-02-07), over plans, payments
// and stops picked by a seeded source: money is never made or lost by a stop. A failure names its
// seed.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { allocationsOfInvoice, creditSum, movementsOfKind } from '../billing/credit-support.ts';
import { openSession, payOf } from '../billing/payments-support.ts';
import { randomOf } from '../reports/random.ts';
import { allRows, cellText, figure, reportOf, sumOf } from '../reports/reports-support.ts';
import {
  agreed,
  type ChargeWorld,
  chargeWorld,
  invoiceNow,
  payIn,
  planOfWork,
  previewStop,
  scheduleOf,
  stopCharged,
  stopChargedRaw,
} from './charge-support.ts';

let w: ChargeWorld;
beforeAll(async () => {
  w = await chargeWorld(2030_04_06);
  await openSession(w.money, w.accountant);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const PRICED = [
  ['root_canal', 36, 'root_molar', 300_000n],
  ['extracted', 38, 'extraction', 80_000n],
  ['root_canal', 46, 'root_molar', 300_000n],
  ['extracted', 48, 'extraction', 80_000n],
] as const;
const total = (all: readonly { amountMinor: bigint }[]) =>
  all.reduce((sum, r) => sum + r.amountMinor, 0n);

describe('stops of any treatments after any payments', () => {
  it.each([1, 2, 3, 4, 5, 6])('keep every sum whole (seed %i)', async (seed) => {
    const random = randomOf(seed);
    const own = PRICED.slice(0, random.between(2, PRICED.length));
    const { plan, patientId } = await planOfWork(
      w,
      own.map(([item, tooth, key]) => [item, tooth, key] as const),
    );
    const ids = plan.items.map((i) => i.id);
    const price = own.reduce((sum, [, , , minor]) => sum + minor, 0n);
    const down = BigInt(random.between(0, 3)) * 20_000n;
    const [inv] = await agreed(w, plan, ids, [
      scheduleOf('SYP', price.toString(), down.toString()),
    ]);
    if (!inv) throw new Error('no invoice');
    let paid = 0n;
    let given = 0n;
    let received = 0n;
    let left = ids.map((id, i) => ({ id, cost: own[i]?.[3] ?? 0n }));
    let due = price;
    while (left.length > 0) {
      const most = Number((due - paid) / 1000n);
      const pay = BigInt(random.between(0, most)) * 1000n;
      if (pay > 0n) {
        // Into the drawer that gives back.
        await payIn(w, inv.id, 'SYP', pay.toString(), w.accountant.cookie);
        paid += pay;
        received += pay;
      }
      const off = random.pick(left);
      left = left.filter((l) => l !== off);
      due -= off.cost;
      const excess = paid > due ? paid - due : 0n;
      const before = await previewStop(w, plan.id, [off.id]);
      expect(before.parts[0]).toMatchObject({
        reduction: { minor: off.cost.toString() },
        excess: { minor: excess.toString() },
        left: { minor: (due - paid + excess).toString() },
      });
      const as = excess === 0n ? null : random.pick(['refund', 'credit'] as const);
      const credit = await creditSum(patientId);
      const body = { itemIds: [off.id], excessAs: as };
      const { receipts, reductions } = await stopCharged(w, plan.id, before, body);
      expect(reductions).toHaveLength(1);
      const cash = total(await movementsOfKind(receipts[0]?.id ?? off.id, 'refund'));
      expect(cash).toBe(as === 'refund' ? -excess : 0n);
      expect((await creditSum(patientId)) > credit).toBe(as === 'credit');
      paid -= excess;
      given += excess;

      const now = await invoiceNow(w, inv.id);
      expect(BigInt(now.totals.balance.minor)).toBe(due - paid);
      const rows = await allocationsOfInvoice(inv.id);
      expect(total(rows)).toBe(paid);
      // No line holds more than it costs, one that left holds nothing, no receipt has less.
      for (const line of now.lines) {
        const held = total(rows.filter((r) => r.invoiceLineId === line.id));
        const gone = now.reductions.some((r) => r.lines.some((l) => l.lineId === line.id));
        expect(held >= 0n && held <= (gone ? 0n : BigInt(line.total.minor))).toBe(true);
      }
      for (const of of Map.groupBy(rows, (r) => r.receiptId).values()) {
        const pairs = of.filter((r) => r.reductionId !== null);
        expect(total(pairs)).toBe(0n);
      }
      // What is scheduled is what is asked for, whatever was paid before it.
      const scheduled =
        BigInt(now.plan?.downPayment.amount.minor ?? 0) +
        (now.plan?.installments ?? []).reduce((sum, i) => sum + BigInt(i.amount.minor), 0n);
      expect(scheduled).toBe(due);
    }
    expect([paid, due]).toEqual([0n, 0n]);
    expect(given).toBe(received);
  });

  it.each(['USD', 'SYP', 'TRY'])('and every report in %s (criterion 22)', async (currency) => {
    const who = { app: w.world.app, cookie: w.owner };
    const query = { period: 'month', currency };
    const whole = await reportOf(who, 'revenue', query);
    expect(whole.reconciliation).toMatchObject({ difference: { minor: '0' }, ok: true });
    for (const groupBy of ['doctor', 'service', 'branch', 'day']) {
      const r = await reportOf(who, 'revenue', { ...query, groupBy });
      for (const kind of ['issued', 'collected']) {
        const i = r.columns.findIndex((c) => c.key === kind);
        const sum = r.groups.reduce((n, g) => n + BigInt(cellText(g.values[i]) || '0'), 0n);
        const all = cellText(figure(whole, kind).value);
        expect([groupBy, kind, sum.toString()]).toEqual([groupBy, kind, all]);
        const rows = await allRows(who, 'revenue', { ...query, rowsKey: kind });
        expect([kind, sumOf(rows, 'amount').toString()]).toEqual([kind, all]);
      }
    }
    if (currency !== 'SYP') return;
    // Everything agreed on was stopped; each invoice and line is converted alone.
    const issued = Number(cellText(figure(whole, 'issued').value));
    expect(Math.abs(issued)).toBeLessThanOrEqual(130 * 24);
  });
});

describe('a payment at the moment of a stop', () => {
  it('one of them is first, and the other is told or fits', async () => {
    for (const round of [1, 2, 3]) {
      const { plan } = await planOfWork(w, [
        ['root_canal', 36, 'root_molar'],
        ['extracted', 38, 'extraction'],
      ]);
      const ids = plan.items.map((i) => i.id);
      const [inv] = await agreed(w, plan, ids, [scheduleOf('SYP', '380000')]);
      const before = await previewStop(w, plan.id, [ids[1] ?? '']);
      const [pay, stop] = await Promise.all([
        payOf(w.money, {
          invoiceIds: [inv?.id ?? ''],
          tenders: [{ currency: 'SYP', amount: '380000' }],
        }),
        stopChargedRaw(w, plan.id, before, { itemIds: [ids[1]] }),
      ]);
      const now = await invoiceNow(w, inv?.id ?? '');
      const held = total(await allocationsOfInvoice(inv?.id ?? ''));
      if (stop.statusCode === 200) {
        // More than it asks for by then: never taken as if it were not reduced.
        expect(pay.statusCode === 201 ? held <= 300_000n : held === 0n).toBe(true);
        expect(now.reductions).toHaveLength(1);
      } else {
        expect([stop.statusCode, pay.statusCode, round]).toEqual([409, 201, round]);
        expect(held).toBe(380_000n);
        expect(now.reductions).toEqual([]);
      }
      expect(BigInt(now.totals.balance.minor)).toBe(
        BigInt(stop.statusCode === 200 ? 300_000 : 380_000) - held,
      );
    }
  });
});
