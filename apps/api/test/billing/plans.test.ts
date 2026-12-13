// Spec A-06 criteria 19 and 43 (slice A-06-07; contract rows «خطة التقسيط» `planNew`, `planEdit`,
// `planPrint`): `PUT /billing/invoices/:id/plan` on an issued or partly paid invoice; the down
// payment and installments sum to the balance (400 `plan_sum_mismatch` with `difference`); no date
// before the branch's today (`past_due_date`); a draft has no plan (409 `not_issued`); a payment
// fills the down payment, then the oldest installment; an edit keeps the rows payments reached
// (409 `paid_installment_locked`) and checks `expectVersion` (409 `stale`); states by the branch
// day (`due` today, `overdue` with `overdueDays`, `upcoming`, `paid`); audited; the schedule print
// and the receipt's next installment. Figures: an implant ×6 = 300 USD.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY } from '../queue/support.ts';
import { get } from '../scheduling/support.ts';
import {
  auditOf,
  creditError,
  creditReason,
  dayPlus,
  planOf,
  shiftPlanBack,
} from './credit-support.ts';
import { openedFor, parsed, readOf } from './invoices-support.ts';
import {
  issued,
  money,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  printBody,
  printOf,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_93);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const SPLIT = [
  { dueDate: dayPlus(DAY, 1), amount: '8333' },
  { dueDate: dayPlus(DAY, 2), amount: '8333' },
  { dueDate: dayPlus(DAY, 3), amount: '8334' },
];

const implants = (time: string) =>
  issued(w, time, [{ serviceId: w.services.implant, quantity: 6 }]);

describe('PUT /billing/invoices/:id/plan: checks', () => {
  it('answers 409 not_issued on a draft', async () => {
    const { invoice } = await openedFor(w, '09:00');
    const res = await planOf(w, invoice, {
      downPayment: '0',
      installments: [{ dueDate: dayPlus(DAY, 1), amount: '150000' }],
    });
    expect(res.statusCode).toBe(409);
    expect(creditError(res).code).toBe('not_issued');
  });

  it('answers 400 plan_sum_mismatch with the difference and past_due_date', async () => {
    const { invoice } = await implants('09:10');
    const short = await planOf(w, invoice, {
      downPayment: '5000',
      installments: SPLIT.map((i) => ({ ...i, amount: '8000' })),
    });
    expect(short.statusCode).toBe(400);
    expect(creditReason(short)).toBe('plan_sum_mismatch');
    expect(creditError(short).difference).toEqual(money('USD', '1000'));
    const past = await planOf(w, invoice, {
      downPayment: '5000',
      installments: [{ dueDate: dayPlus(DAY, -1), amount: '25000' }],
    });
    expect(past.statusCode).toBe(400);
    expect(creditReason(past)).toBe('past_due_date');
  });
});

describe('PUT /billing/invoices/:id/plan: writes', () => {
  it('saves the plan, fills it oldest first and keeps paid rows on an edit', async () => {
    const { invoice } = await implants('09:20');
    const planned = parsed(await planOf(w, invoice, { downPayment: '5000', installments: SPLIT }));
    expect(planned.version).toBeGreaterThan(invoice.version);
    expect(planned.plan).toMatchObject({
      currency: 'USD',
      version: 1,
      downPayment: { amount: money('USD', '5000'), paidReceiptId: null },
    });
    expect(planned.plan?.installments.map((i) => [i.dueDate, i.amount.minor, i.state])).toEqual([
      [dayPlus(DAY, 1), '8333', 'upcoming'],
      [dayPlus(DAY, 2), '8333', 'upcoming'],
      [dayPlus(DAY, 3), '8334', 'upcoming'],
    ]);
    // 70 USD: the 50 USD down payment, then 20 USD of the first installment.
    const { receipt, invoices } = paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '7000' }] }),
    );
    const after = invoices[0];
    expect(after?.plan?.downPayment.paidReceiptId).toBe(receipt.id);
    expect(after?.plan?.installments[0]).toMatchObject({
      paid: money('USD', '2000'),
      state: 'upcoming',
    });
    const print = printBody(await printOf(w, receipt.id, '80'));
    expect(print.nextInstallment).toEqual({
      invoiceId: invoice.id,
      dueDate: dayPlus(DAY, 1),
      amount: money('USD', '6333'),
      state: 'upcoming',
      overdueDays: 0,
    });
    const second = paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '6333' }] }),
    ).invoices[0];
    if (!second?.plan) throw new Error('no plan');
    const first = second.plan.installments[0];
    expect(first?.state).toBe('paid');
    const locked = await planOf(w, second, {
      downPayment: '5000',
      installments: [
        { dueDate: dayPlus(DAY, 1), amount: '9333' },
        { dueDate: dayPlus(DAY, 10), amount: '15667' },
      ],
    });
    expect(locked.statusCode).toBe(409);
    expect(creditError(locked).code).toBe('paid_installment_locked');
    const keep = {
      downPayment: '5000',
      installments: [
        { dueDate: dayPlus(DAY, 1), amount: '8333' },
        { dueDate: dayPlus(DAY, 10), amount: '16667' },
      ],
    };
    const stale = await planOf(w, { id: invoice.id, version: invoice.version }, keep);
    expect(stale.statusCode).toBe(409);
    expect(creditError(stale).code).toBe('stale');
    const edited = parsed(await planOf(w, second, keep));
    expect(edited.plan?.version).toBe(2);
    expect(edited.plan?.installments.map((i) => [i.id === first?.id, i.state])).toEqual([
      [true, 'paid'],
      [false, 'upcoming'],
    ]);
    const rows = (await auditOf(w.day.clinic.clinicId, 'billing.plan_changed')).filter(
      (r) => r.targetId === invoice.id,
    );
    expect(rows).toHaveLength(2);
  });

  it('states each installment by the branch day and prints the schedule', async () => {
    const { invoice } = await implants('09:30');
    parsed(
      await planOf(w, invoice, {
        downPayment: '0',
        installments: [
          { dueDate: dayPlus(DAY, 2), amount: '10000' },
          { dueDate: dayPlus(DAY, 3), amount: '10000' },
          { dueDate: dayPlus(DAY, 4), amount: '10000' },
        ],
      }),
    );
    await shiftPlanBack(invoice.id, 4);
    const read = parsed(await readOf(w, invoice.id));
    expect(read.plan?.installments.map((i) => [i.dueDate, i.state, i.overdueDays])).toEqual([
      [dayPlus(DAY, -2), 'overdue', 2],
      [dayPlus(DAY, -1), 'overdue', 1],
      [DAY, 'due', 0],
    ]);
    const plain = await get(
      w.day.world.app,
      `/billing/invoices/${invoice.id}/print`,
      w.desk.cookie,
    );
    expect(plain.json<{ plan: unknown }>().plan).toBeNull();
    const withPlan = await get(
      w.day.world.app,
      `/billing/invoices/${invoice.id}/print?plan=true`,
      w.desk.cookie,
    );
    expect(withPlan.statusCode).toBe(200);
    expect(withPlan.json<{ plan: { installments: unknown[] } }>().plan.installments).toHaveLength(
      3,
    );
  });
});
