// Spec A-06 criterion 45 (slice A-06-07; contract rows «حساب المريض» `balanceOwes`,
// `balanceOverdue`, `balanceCredit`, `balanceBoth`, `balanceClear`, `balanceNever`, `movements`):
// `GET /billing/patients/:patientId/balance` answers what is owed per currency with equivalents,
// the credit with the day it was first held, the next or overdue installment, an approximate total
// in base and the open invoices; `…/movements` lists invoices, receipts, deposits, refunds, voids
// and credit spent, newest first, by a keyset cursor. A doctor reads own patients only; another
// branch and another clinic get 404; a merged chart reads both charts' rows.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { merged } from '../patients/merge-support.ts';
import { DAY } from '../queue/support.ts';
import { activeMember } from '../team/support.ts';
import {
  balanceBody,
  balanceOf,
  dayPlus,
  depositOf,
  movementsBody,
  movementsOfPatient,
  planOf,
  shiftPlanBack,
} from './credit-support.ts';
import { parsed, visitOf } from './invoices-support.ts';
import {
  issued,
  issuedFor,
  money,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_94);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('GET /billing/patients/:patientId/balance: every drawn state', () => {
  it('never: a chart with no invoice', async () => {
    const { patientId } = await visitOf(w, '09:00');
    expect(balanceBody(await balanceOf(w, patientId))).toMatchObject({
      patientId,
      owes: [],
      credit: { amount: money('USD', '0'), since: null },
      nextInstallment: null,
      approxTotalBase: null,
      openInvoices: [],
      hasInvoices: false,
    });
  });

  it('owes: per currency with equivalents, the open invoices and the total in base', async () => {
    const { patientId, invoice } = await issued(w, '09:10', [{ serviceId: w.services.visit }]);
    const implant = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
    const card = balanceBody(await balanceOf(w, patientId));
    expect(card.hasInvoices).toBe(true);
    expect(card.owes.map((o) => o.amount)).toEqual(
      expect.arrayContaining([money('SYP', '150000'), money('USD', '5000')]),
    );
    expect(card.owes).toHaveLength(2);
    // 1,500 SYP ÷ 130 = 11.54 + 50 USD = 61.54 USD.
    expect(card.approxTotalBase).toEqual(money('USD', '6154'));
    expect(card.openInvoices.map((i) => [i.id, i.state, i.balance])).toEqual([
      [invoice.id, 'issued', money('SYP', '150000')],
      [implant.id, 'issued', money('USD', '5000')],
    ]);
    expect(card.credit.amount).toEqual(money('USD', '0'));
  });

  it('overdue: the installment past its date comes first', async () => {
    const { patientId, invoice } = await issued(w, '09:20', [
      { serviceId: w.services.implant, quantity: 2 },
    ]);
    parsed(
      await planOf(w, invoice, {
        downPayment: '0',
        installments: [
          { dueDate: dayPlus(DAY, 3), amount: '5000' },
          { dueDate: dayPlus(DAY, 9), amount: '5000' },
        ],
      }),
    );
    await shiftPlanBack(invoice.id, 5);
    expect(balanceBody(await balanceOf(w, patientId)).nextInstallment).toEqual({
      invoiceId: invoice.id,
      dueDate: dayPlus(DAY, -2),
      amount: money('USD', '5000'),
      state: 'overdue',
      overdueDays: 2,
    });
  });

  it('credit only, both, and clear', async () => {
    const { patientId, invoice } = await issued(w, '09:30', [{ serviceId: w.services.implant }]);
    paid(await depositOf(w, { patientId, tenders: [{ currency: 'USD', amount: '2000' }] }));
    const both = balanceBody(await balanceOf(w, patientId));
    expect(both.owes.map((o) => o.amount)).toEqual([money('USD', '5000')]);
    expect(both.credit.amount).toEqual(money('USD', '2000'));
    expect(both.credit.since).toEqual(expect.any(String));
    // 50 USD owed less 20 USD of credit.
    expect(both.approxTotalBase).toEqual(money('USD', '3000'));
    paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '5000' }] }),
    );
    const creditOnly = balanceBody(await balanceOf(w, patientId));
    expect(creditOnly).toMatchObject({ owes: [], openInvoices: [], hasInvoices: true });
    expect(creditOnly.credit.amount).toEqual(money('USD', '2000'));
    paid(
      await depositOf(w, {
        kind: 'payment',
        invoiceIds: [(await issuedFor(w, patientId, [{ serviceId: w.services.implant }])).id],
        tenders: [{ currency: 'USD', amount: '3000' }],
        useCredit: '2000',
      }),
    );
    const clear = balanceBody(await balanceOf(w, patientId));
    expect(clear).toMatchObject({
      owes: [],
      credit: { amount: money('USD', '0'), since: null },
      approxTotalBase: null,
      hasInvoices: true,
    });
  });
});

describe('GET /billing/patients/:patientId/movements', () => {
  it('lists newest first by a keyset cursor', async () => {
    const { patientId, invoice } = await issued(w, '09:40', [{ serviceId: w.services.implant }]);
    for (let i = 0; i < 32; i += 1) {
      paid(
        await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '100' }] }),
      );
    }
    paid(await depositOf(w, { patientId, tenders: [{ currency: 'USD', amount: '100' }] }));
    const first = movementsBody(await movementsOfPatient(w, patientId));
    expect(first.items).toHaveLength(30);
    expect(first.items[0]?.kind).toBe('deposit');
    expect(first.nextCursor).toEqual(expect.any(String));
    const rest = movementsBody(await movementsOfPatient(w, patientId, first.nextCursor ?? ''));
    // One invoice, 32 receipts and a deposit.
    expect(rest.items.length + first.items.length).toBe(34);
    expect(rest.items.at(-1)).toMatchObject({ kind: 'invoice', ref: invoice.id });
    expect(rest.nextCursor).toBeNull();
    const all = [...first.items, ...rest.items].map((m) => m.at);
    expect(all).toEqual([...all].sort().reverse());
  });
});

describe('reach', () => {
  it('lets a doctor read own patients only; 404 to another branch and another clinic', async () => {
    const { patientId } = await issued(w, '09:50', [{ serviceId: w.services.visit }]);
    expect((await balanceOf(w, patientId, w.doctor.cookie)).statusCode).toBe(200);
    expect((await movementsOfPatient(w, patientId, undefined, w.doctor.cookie)).statusCode).toBe(
      200,
    );
    const elsewhere = await activeMember(w.day.world, w.day.clinic, [
      { role: 'receptionist', branchId: w.second },
    ]);
    for (const cookie of [w.otherDoctor.cookie, elsewhere.cookie, w.foreign.owner.cookie]) {
      expect((await balanceOf(w, patientId, cookie)).statusCode).toBe(404);
      expect((await movementsOfPatient(w, patientId, undefined, cookie)).statusCode).toBe(404);
    }
  });

  it('reads both charts of a merge, with the credit moved to the kept chart', async () => {
    const { patientId: keep } = await issued(w, '10:00', [{ serviceId: w.services.visit }]);
    const { patientId: other } = await issued(w, '10:10', [{ serviceId: w.services.implant }]);
    paid(await depositOf(w, { patientId: other, tenders: [{ currency: 'USD', amount: '1000' }] }));
    await merged(w.day.world, w.owner, keep, other);
    const card = balanceBody(await balanceOf(w, keep));
    expect(card.owes.map((o) => o.amount)).toEqual(
      expect.arrayContaining([money('SYP', '150000'), money('USD', '5000')]),
    );
    expect(card.credit.amount).toEqual(money('USD', '1000'));
    const moves = movementsBody(await movementsOfPatient(w, keep));
    expect(moves.items.map((m) => m.kind)).toEqual(
      expect.arrayContaining(['invoice', 'invoice', 'deposit']),
    );
  });
});
