// OD-217 and OD-218 (slice A-06-11a; contract rows «الفاتورة» `partial`, `paid`, `oldBalance`):
// * `Invoice.payments[]` lists the part of a receipt paid from the patient's credit as its own
//   `credit_applied` entry and the cash part as `payment`; over several invoices the credit goes
//   to the oldest first;
// * a deposit lists the whole amount it holds while the invoice is a draft and what it applied
//   once issued (the excess became credit, OD-206);
// * `openBalanceElsewhere[]` names each open invoice's branch, this branch's and another's.
// Figures at the world's rates (SYP receive 130 per USD), worked by hand in the comments.
import { invoice } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { depositOf } from './credit-support.ts';
import { issueOf, openedFor, parsed, readOf } from './invoices-support.ts';
import {
  issued,
  issuedFor,
  money,
  type PaymentWorld,
  paid,
  paymentWorld,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_141);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

/** A patient with 10.00 USD of credit (a 1,300 SYP deposit with no invoice) and a visit booked. */
async function withCredit(time: string): Promise<string> {
  const { patientId } = await issued(w, time, [{ serviceId: w.services.implant }]);
  paid(await depositOf(w, { patientId, tenders: [{ currency: 'SYP', amount: '130000' }] }));
  return patientId;
}

describe('Invoice.payments[] with credit (OD-217)', () => {
  it('lists the credit part as credit_applied and the cash part as payment', async () => {
    const patientId = await withCredit('09:00');
    const inv = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    // 5.00 USD of credit × 130 = 650 SYP; 850 SYP cash; 1,500 SYP in all.
    const { receipt, invoices } = paid(
      await depositOf(w, {
        kind: 'payment',
        invoiceIds: [inv.id],
        tenders: [{ currency: 'SYP', amount: '85000' }],
        useCredit: '500',
      }),
    );
    const expected = [
      expect.objectContaining({
        receiptId: receipt.id,
        kind: 'credit_applied',
        amount: money('SYP', '65000'),
      }),
      expect.objectContaining({
        receiptId: receipt.id,
        kind: 'payment',
        amount: money('SYP', '85000'),
      }),
    ];
    expect(invoices[0]?.payments).toEqual(expected);
    expect(parsed(await readOf(w, inv.id)).payments).toEqual(expected);
  });

  it('gives the credit to the oldest invoice first over several invoices', async () => {
    const patientId = await withCredit('09:10');
    const first = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    const second = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    // 10.00 USD of credit = 1,300 SYP to the first invoice; 1,700 SYP cash: 200 + 1,500.
    const { invoices } = paid(
      await depositOf(w, {
        kind: 'payment',
        invoiceIds: [first.id, second.id],
        tenders: [{ currency: 'SYP', amount: '170000' }],
        useCredit: '1000',
      }),
    );
    const byId = new Map(invoices.map((i) => [i.id, i.payments]));
    expect(byId.get(first.id)?.map((p) => [p.kind, p.amount.minor])).toEqual([
      ['credit_applied', '130000'],
      ['payment', '20000'],
    ]);
    expect(byId.get(second.id)?.map((p) => [p.kind, p.amount.minor])).toEqual([
      ['payment', '150000'],
    ]);
  });
});

describe('Invoice.payments[] with a deposit (OD-217)', () => {
  it('lists the amount held on a draft and what it applied once issued', async () => {
    const { invoice: draft } = await openedFor(w, '09:20');
    // 20 USD × 130 = 2,600 SYP held on a 1,500 SYP draft.
    const { receipt, invoices } = paid(
      await depositOf(w, {
        invoiceIds: [draft.id],
        tenders: [{ currency: 'USD', amount: '2000' }],
      }),
    );
    expect(invoices[0]?.payments).toEqual([
      expect.objectContaining({
        receiptId: receipt.id,
        kind: 'deposit',
        amount: money('SYP', '260000'),
      }),
    ]);
    const done = parsed(await issueOf(w, invoices[0] ?? draft));
    expect(done.state).toBe('paid');
    // 1,500 SYP applied; the 1,100 SYP above the total became credit.
    expect(done.payments).toEqual([
      expect.objectContaining({
        receiptId: receipt.id,
        kind: 'deposit',
        amount: money('SYP', '150000'),
      }),
    ]);
  });
});

describe('Invoice.openBalanceElsewhere[] (OD-218)', () => {
  it('names the branch of each of the patient’s other open invoices', async () => {
    const { patientId, invoice: here } = await issued(w, '09:30', [
      { serviceId: w.services.visit },
    ]);
    const there = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
    await superuserDb(workerDatabaseName())
      .update(invoice)
      .set({ branchId: w.second })
      .where(eq(invoice.id, there.id));
    const current = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    const read = parsed(await readOf(w, current.id));
    // `issued` stamps 09:30 and `issuedFor` the clock's time, so which came first is the clock's;
    // the order (oldest first) is not what this test checks.
    expect(read.openBalanceElsewhere).toHaveLength(2);
    expect(read.openBalanceElsewhere).toEqual(
      expect.arrayContaining([
        {
          id: here.id,
          number: here.number,
          balance: money('SYP', '150000'),
          branchId: w.branchId,
          branchName: expect.any(String) as unknown,
        },
        {
          id: there.id,
          number: there.number,
          balance: money('USD', '5000'),
          branchId: w.second,
          branchName: 'فرع اعزاز',
        },
      ]),
    );
  });
});
