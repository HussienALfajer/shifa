// Audit BIL-4 and BIL-5 (spec A-06 criteria 28, 48): an offline payment that spent the patient's
// credit. An invoice paid or voided on another device meanwhile never refuses it, so its cash is
// never lost; credit spent elsewhere meanwhile leaves the invoice owing the rest and the change
// the device gave recorded (`credit_gone`). The arithmetic alone: test/billing/offline-credit.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { creditSum, depositOf } from '../billing/credit-support.ts';
import { voided, voidOf } from '../billing/invoices-support.ts';
import { issued, issuedFor, paid, payOf } from '../billing/payments-support.ts';
import {
  type CashWorld,
  cashWorld,
  deskOne,
  invoiceRow,
  movementsOf,
  payCmd,
} from './billing-support.ts';

let w: CashWorld;

beforeAll(async () => {
  w = await cashWorld(2026_12_261);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

/** A USD invoice of 100.00 whose patient has `credit` cents of credit. */
async function withCredit(time: string, credit: string) {
  const { patientId, invoice } = await issued(w, time, [
    { serviceId: w.services.implant, quantity: 2 },
  ]);
  paid(await depositOf(w, { patientId, tenders: [{ currency: 'USD', amount: credit }] }));
  expect(await creditSum(patientId)).toBe(BigInt(credit));
  return { patientId, invoice };
}

const cashUsd = (amount: string) => [{ currency: 'USD', amount }];
const drawer = async (receiptId: string | undefined) =>
  (await movementsOf(receiptId ?? '')).map((m) => [m.kind, m.amountMinor]);

describe('an offline payment that spent credit on an invoice settled meanwhile (BIL-4)', () => {
  it('is kept when the invoice was paid: the credit stays the patient’s, the cash joins it', async () => {
    const { patientId, invoice } = await withCredit('11:00', '5000');
    paid(await payOf(w, { invoiceIds: [invoice.id], tenders: cashUsd('10000') }));
    const r = await deskOne(
      w,
      payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: cashUsd('5000'),
        useCredit: '5000',
        dueSeen: '10000',
        provisionalNumber: 31,
      }),
    );
    expect(r.outcome).toBe('applied');
    expect(r.notice).toEqual({
      code: 'overpaid_to_credit',
      credit: { currency: 'USD', minor: '5000' },
    });
    expect(await drawer(r.created?.receiptId ?? undefined)).toEqual([['sale', 5000n]]);
    expect(await creditSum(patientId)).toBe(10000n);
  });

  it('is kept when the invoice was partly paid', async () => {
    const { patientId, invoice } = await withCredit('11:20', '5000');
    paid(await payOf(w, { invoiceIds: [invoice.id], tenders: cashUsd('6000') }));
    const r = await deskOne(
      w,
      payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: cashUsd('5000'),
        useCredit: '5000',
        dueSeen: '10000',
        provisionalNumber: 32,
      }),
    );
    expect(r.outcome).toBe('applied');
    expect((await invoiceRow(invoice.id)).state).toBe('paid');
    // 40.00 was owed: 10.00 of the cash is over, and the 50.00 of credit is untouched in effect.
    expect(await creditSum(patientId)).toBe(6000n);
  });

  it('is kept when the invoice was voided', async () => {
    const { patientId, invoice } = await withCredit('11:40', '5000');
    voided(await voidOf(w, invoice, {}));
    const r = await deskOne(
      w,
      payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: cashUsd('5000'),
        useCredit: '5000',
        dueSeen: '10000',
        provisionalNumber: 33,
      }),
    );
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('invoice_voided_online');
    expect(await drawer(r.created?.receiptId ?? undefined)).toEqual([['sale', 5000n]]);
    expect(await creditSum(patientId)).toBe(10000n);
  });
});

describe('credit spent on another device meanwhile (BIL-5)', () => {
  it('keeps the change given and says what is still owed: credit_gone', async () => {
    const { patientId, invoice } = await withCredit('12:00', '5000');
    const other = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
    paid(await depositOf(w, { kind: 'payment', invoiceIds: [other.id], useCredit: '5000' }));
    expect(await creditSum(patientId)).toBe(0n);
    // 60.00 in cash with 50.00 of credit for the 100.00 due: the desk gave 10.00 back.
    const r = await deskOne(
      w,
      payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: cashUsd('6000'),
        useCredit: '5000',
        changeCurrencies: ['USD'],
        dueSeen: '10000',
        provisionalNumber: 34,
      }),
    );
    expect(r.outcome).toBe('applied');
    expect(r.notice).toEqual({ code: 'credit_gone', owed: { currency: 'USD', minor: '5000' } });
    const moved = await drawer(r.created?.receiptId ?? undefined);
    expect(moved).toHaveLength(1);
    expect(moved[0]?.[1]).toBe(5000n);
    expect((await invoiceRow(invoice.id)).paidMinor).toBe(5000n);
    expect(await creditSum(patientId)).toBe(0n);
  });
});
