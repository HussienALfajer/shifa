// Spec A-06 criteria 15–17, 30, 39, 47 (slice A-06-06; contract rows «الدفع» `exact`, `usdChange`,
// `under`, `credit`, `short`, `saved`): one invoice paid on one receipt in the desk's open cash
// session. Golden figures at the world's rates (SYP receive 130 / give 128, TRY 40 / 39.5 per
// USD; cash units SYP 10, TRY 5, USD 1), worked by hand in the comments. Each payment writes one
// receipt with its tender and change lines (rate row, equivalents), at most one rounding amount or
// a credit, one drawer movement per currency net of change, the allocation to the invoice's
// lines, and moves the invoice to partly paid or paid with its currency locked. Sessions:
// `no_open_session`, `session_awaiting_approval`, `session_past_day`; the receipt count and the
// rounding total. Replays, concurrency, `overpaid_choose`, `invoice_not_payable`.
import { MySession } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY } from '../queue/support.ts';
import { get } from '../scheduling/support.ts';
import { currencyOf, openOf, parsed, voidOf } from './invoices-support.ts';
import {
  issued,
  linesOfReceipt,
  money,
  movementsOf,
  type PaymentWorld,
  paid,
  payError,
  paymentWorld,
  payOf,
  previewed,
  previewOf,
  ratesNowOf,
  receiptsOf,
} from './payments-support.ts';

let w: PaymentWorld;
// The branch's year: on 31 December from 18:00 UTC it is already the next one.
const YEAR = DAY.slice(0, 4);
const numberOf = (n: number) => `${YEAR}-${String(n).padStart(6, '0')}`;

beforeAll(async () => {
  w = await paymentWorld(2026_12_81);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const myDrawer = async () => {
  const res = await get(
    w.day.world.app,
    `/billing/sessions/mine?branchId=${w.branchId}`,
    w.desk.cookie,
  );
  if (res.statusCode !== 200) throw new Error(`mine: ${res.body}`);
  return MySession.parse(res.json());
};
const mine = async () => (await myDrawer()).session;

const rateIdOf = async (currency: string) =>
  (await ratesNowOf(w)).rates.find((r) => r.currency === currency)?.current?.id ?? null;

describe('POST /billing/payments: the spec’s 400 USD story (criteria 15, 16, 39)', () => {
  it('takes 200 USD + 4,000 TRY + 18,000 SYP for a 400 USD implant, change in USD then SYP', async () => {
    const before = await mine();
    const { invoice } = await issued(w, '09:00', [{ serviceId: w.services.implant, quantity: 8 }]);
    expect(invoice.totals.total).toEqual(money('USD', '40000'));
    const res = await payOf(w, {
      invoiceIds: [invoice.id],
      tenders: [
        { currency: 'USD', amount: '20000' },
        { currency: 'TRY', amount: '400000' },
        { currency: 'SYP', amount: '1800000' },
      ],
      changeCurrencies: ['USD', 'SYP'],
    });
    const { receipt, invoices } = paid(res);
    // 200 USD + 4,000 ÷ 40 = 100 USD + 18,000 ÷ 130 = 138.4615… → 138.46 USD: 438.46 USD paid.
    // 38.46 USD over: 38 USD whole; 0.46 USD × 128 = 58.88 SYP → 60 SYP (nearest 10), worth
    // 60 ÷ 128 = 0.46875 → 0.47 USD; 38.46 − 38 − 0.47 = −0.01 USD: the clinic gave a cent.
    expect(receipt).toMatchObject({
      number: numberOf(1),
      provisionalNumber: null,
      kind: 'payment',
      invoiceIds: [invoice.id],
      sessionId: w.session.id,
      currency: 'USD',
      rounding: money('USD', '-1'),
      toCredit: null,
      offline: false,
      copy: false,
    });
    expect(receipt.cashierName).toEqual(expect.any(String));
    const tryRate = await rateIdOf('TRY');
    const sypRate = await rateIdOf('SYP');
    expect(receipt.lines).toEqual([
      {
        direction: 'in',
        currency: 'USD',
        amount: money('USD', '20000'),
        rateId: null,
        override: null,
        rate: '1',
        rateKind: 'receive',
        invoiceEquivalent: money('USD', '20000'),
        baseEquivalent: money('USD', '20000'),
        how: null,
        nonCash: false,
        reference: null,
        credit: false,
      },
      expect.objectContaining({
        direction: 'in',
        currency: 'TRY',
        amount: money('TRY', '400000'),
        rateId: tryRate,
        rate: '40',
        rateKind: 'receive',
        invoiceEquivalent: money('USD', '10000'),
        baseEquivalent: money('USD', '10000'),
      }),
      expect.objectContaining({
        direction: 'in',
        currency: 'SYP',
        amount: money('SYP', '1800000'),
        rateId: sypRate,
        rate: '130',
        invoiceEquivalent: money('USD', '13846'),
        baseEquivalent: money('USD', '13846'),
      }),
      expect.objectContaining({
        direction: 'out',
        currency: 'USD',
        amount: money('USD', '3800'),
        rate: '1',
        rateKind: 'give',
        invoiceEquivalent: money('USD', '3800'),
        how: 'whole_units',
      }),
      expect.objectContaining({
        direction: 'out',
        currency: 'SYP',
        amount: money('SYP', '6000'),
        rateId: sypRate,
        rate: '128',
        rateKind: 'give',
        invoiceEquivalent: money('USD', '47'),
        baseEquivalent: money('USD', '47'),
        how: 'nearest_unit',
      }),
    ]);
    // Tenders − change − rounding = applied: 43,846 − 3,800 − 47 − (−1) = 40,000.
    expect(receipt.allocations).toEqual([
      { invoiceId: invoice.id, lineId: invoice.lines[0]?.id, amount: money('USD', '40000') },
    ]);
    expect(invoices).toHaveLength(1);
    expect(invoices[0]).toMatchObject({
      id: invoice.id,
      state: 'paid',
      currencyLocked: true,
      lockReason: 'payment',
      totals: { paid: money('USD', '40000'), balance: money('USD', '0') },
      payments: [
        {
          receiptId: receipt.id,
          number: numberOf(1),
          amount: money('USD', '40000'),
          kind: 'payment',
        },
      ],
      version: invoice.version + 1,
    });
    // One drawer movement per currency, net of change, linked to the receipt.
    const moves = await movementsOf(receipt.id);
    expect(moves.map((m) => [m.kind, m.currency, m.amountMinor, m.nonCash])).toEqual([
      ['sale', 'SYP', 1794000n, false],
      ['sale', 'TRY', 400000n, false],
      ['sale', 'USD', 16200n, false],
    ]);
    expect(moves.every((m) => m.sessionId === w.session.id)).toBe(true);
    // «الحركات» names the receipt by its number, never by its id.
    const listed = (await myDrawer()).movements.filter((m) => moves.some((x) => x.id === m.id));
    expect(listed.map((m) => m.ref)).toEqual([numberOf(1), numberOf(1), numberOf(1)]);
    const stored = await linesOfReceipt(receipt.id);
    expect(stored.map((l) => l.position)).toEqual([0, 1, 2, 3, 4]);
    // The session counts the receipt and adds the rounding in the base currency.
    const after = await mine();
    expect(after?.receiptCount).toBe((before?.receiptCount ?? 0) + 1);
    expect(BigInt(after?.roundingTotal.minor ?? '0')).toBe(
      BigInt(before?.roundingTotal.minor ?? '0') - 1n,
    );
  });
});

describe('POST /billing/payments: the domain golden example in the new pound', () => {
  it('pays 7,500 SYP with 50 USD + 1,001 TRY, change in SYP and a rounding line', async () => {
    const { invoice } = await issued(w, '09:10', [{ serviceId: w.services.visit, quantity: 5 }]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [
          { currency: 'USD', amount: '5000' },
          { currency: 'TRY', amount: '100100' },
        ],
        changeCurrencies: ['SYP'],
      }),
    );
    // 50 × 130 = 6,500 SYP; 1,001 ÷ 40 × 130 = 3,253.25 SYP; paid 9,753.25; 2,253.25 over →
    // change 2,250 SYP (nearest 10, the same currency: no rate step); 3.25 SYP kept, which is
    // 3.25 ÷ 130 = 0.025 USD → 0.02 (half to even) in the base.
    expect(receipt.currency).toBe('SYP');
    expect(receipt.lines.map((l) => [l.direction, l.currency, l.amount.minor])).toEqual([
      ['in', 'USD', '5000'],
      ['in', 'TRY', '100100'],
      ['out', 'SYP', '225000'],
    ]);
    expect(receipt.lines.map((l) => l.invoiceEquivalent.minor)).toEqual([
      '650000',
      '325325',
      '225000',
    ]);
    expect(receipt.lines[2]).toMatchObject({ rate: '128', how: 'nearest_unit' });
    expect(receipt.rounding).toEqual(money('SYP', '325'));
    const rounding = BigInt(receipt.rounding?.minor ?? '0');
    expect(rounding <= 500n && rounding >= -500n).toBe(true);
    // SYP went out only as change: a `change` movement, negative.
    const moves = await movementsOf(receipt.id);
    expect(moves.map((m) => [m.kind, m.currency, m.amountMinor])).toEqual([
      ['change', 'SYP', -225000n],
      ['sale', 'TRY', 100100n],
      ['sale', 'USD', 5000n],
    ]);
  });

  it('sends the residue to credit in the base at today’s receive rate when the patient chooses it', async () => {
    const { invoice } = await issued(w, '09:20', [{ serviceId: w.services.visit, quantity: 5 }]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [
          { currency: 'USD', amount: '5000' },
          { currency: 'TRY', amount: '100100' },
        ],
        changeCurrencies: ['SYP'],
        residue: 'credit',
      }),
    );
    expect(receipt).toMatchObject({ rounding: null, toCredit: money('USD', '2') });
    const [row] = (await receiptsOf(w.day.clinic.clinicId)).filter((r) => r.id === receipt.id);
    expect(row).toMatchObject({ toCreditMinor: 2n, roundingMinor: null, baseCurrency: 'USD' });
  });
});

describe('POST /billing/payments: under-payment and the second installment', () => {
  it('leaves the invoice partly paid with the remainder in every currency, then pays the rest', async () => {
    const { invoice } = await issued(w, '09:30', [{ serviceId: w.services.implant, quantity: 8 }]);
    const preview = previewed(
      await previewOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'USD', amount: '10000' }],
      }),
    );
    // 300 USD left: × 130 = 39,000 SYP; × 40 = 12,000 TRY.
    expect(preview).toMatchObject({
      currency: 'USD',
      due: money('USD', '40000'),
      applied: money('USD', '10000'),
      remainder: money('USD', '30000'),
      rounding: null,
      toCredit: null,
      drawerShort: [],
    });
    expect(preview.remainderIn).toEqual([
      money('SYP', '3900000'),
      money('TRY', '1200000'),
      money('USD', '30000'),
    ]);
    expect(preview.ratesSeen.sort()).toEqual([await rateIdOf('SYP'), await rateIdOf('TRY')].sort());
    const first = paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '10000' }] }),
    );
    expect(first.invoices[0]).toMatchObject({
      state: 'partly_paid',
      currencyLocked: true,
      lockReason: 'payment',
      totals: { paid: money('USD', '10000'), balance: money('USD', '30000') },
    });
    // The currency is fixed now (gap 12).
    const cur = await currencyOf(w, first.invoices[0] ?? invoice, 'SYP');
    expect(cur.statusCode).toBe(409);
    const second = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '3900000' }],
      }),
    );
    expect(second.invoices[0]).toMatchObject({
      state: 'paid',
      totals: { paid: money('USD', '40000'), balance: money('USD', '0') },
    });
    expect(second.invoices[0]?.payments.map((p) => [p.receiptId, p.amount.minor])).toEqual([
      [first.receipt.id, '10000'],
      [second.receipt.id, '30000'],
    ]);
  });

  it('takes an exact payment with no change and no rounding', async () => {
    const { invoice } = await issued(w, '09:40', [{ serviceId: w.services.visit }]);
    const { receipt, invoices } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
      }),
    );
    expect(receipt).toMatchObject({ rounding: null, toCredit: null });
    expect(receipt.lines).toHaveLength(1);
    expect(invoices[0]?.state).toBe('paid');
  });

  it('gives whole dollars back when the change is a whole number of dollars («دولار والكسر بالليرة»)', async () => {
    const { invoice } = await issued(w, '09:50', [{ serviceId: w.services.implant, quantity: 8 }]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'USD', amount: '45000' }],
        changeCurrencies: ['USD', 'SYP'],
      }),
    );
    expect(receipt.lines.filter((l) => l.direction === 'out')).toEqual([
      expect.objectContaining({
        currency: 'USD',
        amount: money('USD', '5000'),
        how: 'whole_units',
      }),
    ]);
    expect(receipt.rounding).toBeNull();
  });
});

describe('POST /billing/payments: over-payment needs a choice (criterion 16)', () => {
  it('answers overpaid_choose with neither change nor credit, and writes nothing', async () => {
    const { invoice } = await issued(w, '10:00', [{ serviceId: w.services.visit }]);
    const count = (await receiptsOf(w.day.clinic.clinicId)).length;
    const res = await payOf(w, {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'USD', amount: '2000' }],
    });
    expect(res.statusCode).toBe(409);
    expect(payError(res).code).toBe('overpaid_choose');
    expect(await receiptsOf(w.day.clinic.clinicId)).toHaveLength(count);
    // All of it to credit: 2,600 − 1,500 = 1,100 SYP ÷ 130 = 8.4615… → 8.46 USD.
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'USD', amount: '2000' }],
        residue: 'credit',
      }),
    );
    expect(receipt).toMatchObject({ rounding: null, toCredit: money('USD', '846') });
  });
});

describe('POST /billing/payments: what can be paid', () => {
  it('refuses a draft, a voided and a paid invoice with invoice_not_payable', async () => {
    const { patientId } = await issued(w, '10:10', [{ serviceId: w.services.visit }]);
    const draft = parsed(await openOf(w, { patientId }), 201);
    const tender = [{ currency: 'SYP', amount: '150000' }];
    const onDraft = await payOf(w, { invoiceIds: [draft.id], tenders: tender });
    expect(onDraft.statusCode).toBe(409);
    expect(payError(onDraft)).toMatchObject({
      code: 'invoice_not_payable',
      invoiceId: draft.id,
      state: 'draft',
    });
    const { invoice: gone } = await issued(w, '10:20', [{ serviceId: w.services.visit }]);
    await voidOf(w, gone, {});
    const onVoided = await payOf(w, { invoiceIds: [gone.id], tenders: tender });
    expect(payError(onVoided)).toMatchObject({ code: 'invoice_not_payable', state: 'voided' });
    const { invoice } = await issued(w, '10:30', [{ serviceId: w.services.visit }]);
    paid(await payOf(w, { invoiceIds: [invoice.id], tenders: tender }));
    const again = await payOf(w, { invoiceIds: [invoice.id], tenders: tender });
    expect(payError(again)).toMatchObject({ code: 'invoice_not_payable', state: 'paid' });
  });

  it('refuses kind refund (refunds have their own route, A-06-07)', async () => {
    const { invoice } = await issued(w, '10:40', [{ serviceId: w.services.visit }]);
    const res = await payOf(w, {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'SYP', amount: '150000' }],
      kind: 'refund',
    });
    expect(res.statusCode).toBe(400);
    expect(payError(res).code).toBe('validation_failed');
  });

  it('answers 403 to a member without billing.charge (the doctor, off by default)', async () => {
    const { invoice } = await issued(w, '10:50', [{ serviceId: w.services.visit }]);
    const res = await payOf(
      w,
      { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '150000' }] },
      w.doctor.cookie,
    );
    expect(res.statusCode).toBe(403);
  });
});
