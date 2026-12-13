// Review fixes of slice A-06-06 (spec A-06 criteria 8, 15, 21; gap 20): a currency the branch does
// not take is refused as a tender or as change (400 `currency_off`); a payment's own rate is never
// put on a transfer (400 `override_non_cash`); change given at a payment's own rate below the give
// side records that rate, not today's row; two concurrent requests with one command id answer the
// same receipt.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { get, post, put } from '../scheduling/support.ts';
import {
  issued,
  issuedFor,
  money,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  payReason,
  receiptsOf,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_85);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('a currency the branch does not take (review B1)', () => {
  it('is refused as a tender and as change with currency_off', async () => {
    const settings = await get(w.day.world.app, '/billing/settings', w.owner);
    const version = settings.json<{ version: number }>().version;
    const saved = await put(
      w.day.world.app,
      '/billing/settings',
      { expectVersion: version, branches: [{ branchId: w.second, enabled: ['SYP', 'USD'] }] },
      w.owner,
    );
    expect(saved.statusCode).toBe(200);
    const opened = await post(
      w.day.world.app,
      '/billing/sessions',
      {
        branchId: w.second,
        float: [
          { currency: 'SYP', minor: '500000' },
          { currency: 'USD', minor: '10000' },
        ],
      },
      w.accountant.cookie,
    );
    expect(opened.statusCode).toBe(201);
    const { patientId } = await issued(w, '09:00', [{ serviceId: w.services.visit }]);
    const invoice = await issuedFor(w, patientId, [{ serviceId: w.services.visit }], {
      branchId: w.second,
    });
    const tender = await payOf(
      w,
      { invoiceIds: [invoice.id], tenders: [{ currency: 'TRY', amount: '20000' }] },
      w.accountant.cookie,
    );
    expect(tender.statusCode).toBe(400);
    expect(payReason(tender)).toBe('currency_off');
    const change = await payOf(
      w,
      {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'USD', amount: '2000' }],
        changeCurrencies: ['TRY'],
      },
      w.accountant.cookie,
    );
    expect(payReason(change)).toBe('currency_off');
  });
});

describe('a payment’s own rate (review B2, N2)', () => {
  it('is never put on a transfer', async () => {
    await openSession(w, w.accountant);
    const { invoice } = await issued(w, '09:10', [{ serviceId: w.services.implant }]);
    const res = await payOf(
      w,
      {
        invoiceIds: [invoice.id],
        tenders: [
          { currency: 'SYP', amount: '400000', override: { rate: '131', reasonCode: 'agreed' } },
          { currency: 'SYP', amount: '250000', nonCash: true, reference: 'حوالة 1' },
        ],
      },
      w.accountant.cookie,
    );
    expect(res.statusCode).toBe(400);
    expect(payReason(res)).toBe('override_non_cash');
  });

  it('records itself on change given below today’s give side', async () => {
    const { invoice } = await issued(w, '09:20', [{ serviceId: w.services.implant }]);
    const { receipt } = paid(
      await payOf(
        w,
        {
          invoiceIds: [invoice.id],
          tenders: [
            { currency: 'SYP', amount: '700000', override: { rate: '127', reasonCode: 'agreed' } },
          ],
          changeCurrencies: ['SYP'],
        },
        w.accountant.cookie,
      ),
    );
    expect(receipt.lines.find((l) => l.direction === 'out')).toMatchObject({
      currency: 'SYP',
      rateId: null,
      override: { rate: '127', reasonCode: 'agreed' },
      rate: '127',
    });
  });
});

describe('a transfer above what is due (security review B1)', () => {
  it('is refused, so a transfer never pays out cash change, credit or rounding', async () => {
    const { invoice } = await issued(w, '09:40', [{ serviceId: w.services.visit }]);
    const transfer = { currency: 'SYP', amount: '1000000', nonCash: true, reference: 'حوالة 2' };
    const res = await payOf(w, {
      invoiceIds: [invoice.id],
      tenders: [transfer],
      changeCurrencies: ['USD'],
    });
    expect(res.statusCode).toBe(400);
    expect(payReason(res)).toBe('transfer_over_due');
    // A part transfer with the rest in cash: change comes from the cash only.
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [
          { ...transfer, amount: '100000' },
          { currency: 'USD', amount: '1000' },
        ],
        changeCurrencies: ['USD'],
      }),
    );
    expect(receipt.lines.filter((l) => l.direction === 'out').map((l) => l.currency)).toEqual([
      'USD',
    ]);
  });
});

describe('a retry racing the first request (review N1, gap 20)', () => {
  it('answers the same receipt to both', async () => {
    const { invoice } = await issued(w, '09:30', [{ serviceId: w.services.visit }]);
    const count = (await receiptsOf(w.day.clinic.clinicId)).length;
    const body = {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'SYP', amount: '150000' }],
      commandId: randomUUID(),
    };
    const [a, b] = await Promise.all([payOf(w, body), payOf(w, body)]);
    const first = paid(a);
    expect(paid(b).receipt.id).toBe(first.receipt.id);
    expect(await receiptsOf(w.day.clinic.clinicId)).toHaveLength(count + 1);
    expect(first.invoices[0]?.totals.paid).toEqual(money('SYP', '150000'));
  });
});
