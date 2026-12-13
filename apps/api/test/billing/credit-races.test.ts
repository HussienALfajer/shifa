// Review findings of slice A-06-07 (B1, B2): a refund out of the patient's credit holds the credit
// as a payment spending it does, so the two never spend the same money; and a merge moves a
// chart's credit whole when it was gained in one branch and spent in another (credit is
// clinic-wide, so a branch's own sum can be below zero).
import { patientCreditEntry } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { merged } from '../patients/merge-support.ts';
import { creditOf, creditSum, depositOf, refundOf } from './credit-support.ts';
import {
  issued,
  issuedFor,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_96);
  await openSession(w, w.accountant);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('credit spent by a refund and a payment at once', () => {
  it('lets one of them spend it and never takes the balance below zero', async () => {
    const { patientId } = await issued(w, '09:00', [{ serviceId: w.services.visit }]);
    paid(await depositOf(w, { patientId, tenders: [{ currency: 'USD', amount: '1000' }] }));
    const implant = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
    const results = await Promise.all([
      refundOf(w, { patientId, to: 'cash' }),
      depositOf(w, {
        kind: 'payment',
        invoiceIds: [implant.id],
        tenders: [{ currency: 'USD', amount: '4000' }],
        useCredit: '1000',
      }),
    ]);
    const ok = results.filter((r) => r.statusCode === 201);
    expect(ok).toHaveLength(1);
    expect(await creditSum(patientId)).toBe(0n);
  });
});

describe('a merge of credit gained in one branch and spent in another', () => {
  it('moves the chart’s whole balance to the kept chart', async () => {
    const { patientId: keep } = await issued(w, '10:00', [{ serviceId: w.services.visit }]);
    const { patientId: other } = await issued(w, '10:10', [{ serviceId: w.services.visit }]);
    paid(await depositOf(w, { patientId: other, tenders: [{ currency: 'USD', amount: '1000' }] }));
    // 4 USD of it spent in the second branch (as an invoice there would).
    const [gained] = await creditOf([other]);
    await superuserDb(workerDatabaseName())
      .insert(patientCreditEntry)
      .values({
        tenantId: w.day.clinic.clinicId,
        patientId: other,
        branchId: w.second,
        source: 'applied',
        amountMinor: -400n,
        baseCurrency: 'USD',
        receiptId: gained?.receiptId ?? null,
        createdBy: gained?.createdBy ?? '',
        createdAt: new Date((gained?.createdAt.getTime() ?? 0) + 1000),
      });
    await merged(w.day.world, w.owner, keep, other);
    expect(await creditSum(other)).toBe(0n);
    expect(await creditSum(keep)).toBe(600n);
    const moved = (await creditOf([keep])).filter((r) => r.source === 'merged_in');
    expect(moved.map((r) => [r.amountMinor, r.branchId])).toEqual([[600n, w.second]]);
  });
});
