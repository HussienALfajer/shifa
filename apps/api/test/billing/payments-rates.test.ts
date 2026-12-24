// Spec A-06 criteria 8, 21, 30, 33, 39–41 and OD-201, OD-202 (slice A-06-06; contract rows «الدفع»
// `transfer`, `override`, `newRate`, `noRate`, «دفع الكل، الأقدم أولًا»): a payment refused with
// `rates_changed` when a rate was entered since the dialog read them (nothing written; the retry
// with the new ids saves); its own rate for a currency with `billing.rates.override` in the
// branch, within the clinic's maximum, audited with ids and codes only; an SYP transfer with its
// reference outside the drawer's cash; several invoices of one patient worked out in the oldest
// invoice's currency and settled oldest first, each in its own currency; the cashier's
// allocation; a hand-computed month of collections per doctor and service from allocations; and,
// last (it moves today's TRY rate to yesterday), the invoice currency taken at its snapshot rate
// with no rate today while other currencies are refused.
import { workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditOf } from './credit-support.ts';
import {
  allocationsOf,
  issued,
  issuedFor,
  linesOfReceipt,
  money,
  movementsOf,
  openSession,
  overrideAudit,
  type PaymentWorld,
  paid,
  payError,
  paymentWorld,
  payOf,
  payReason,
  post,
  previewed,
  previewOf,
  ratesNowOf,
  receiptsOf,
  seenNow,
  setKey,
} from './payments-support.ts';
import { collectionsByDoctor, moveRateToYesterday, sessionNonCash } from './payments-world.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_83);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const enterRate = async (currency: string, receive: string, give?: string) => {
  const res = await post(
    w.day.world.app,
    '/billing/rates',
    { currency, scope: 'clinic', receive, ...(give ? { give } : {}) },
    w.owner,
  );
  if (res.statusCode !== 201) throw new Error(`rate: ${res.body}`);
};

describe('POST /billing/payments: rates entered while the dialog is open (criterion 41)', () => {
  it('refuses with the fresh rates and writes nothing; the retry with the new ids saves', async () => {
    const { invoice } = await issued(w, '09:00', [{ serviceId: w.services.visit }]);
    const seen = await seenNow(w);
    await enterRate('SYP', '131', '129');
    const count = (await receiptsOf(w.day.clinic.clinicId)).length;
    const body = {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'USD', amount: '2000' }],
      changeCurrencies: ['SYP'],
    };
    const res = await payOf(w, { ...body, ratesSeen: seen });
    expect(res.statusCode).toBe(409);
    const error = payError(res);
    expect(error.code).toBe('rates_changed');
    const fresh = await ratesNowOf(w);
    expect(error.rates?.rates.find((r) => r.currency === 'SYP')?.current?.id).toBe(
      fresh.rates.find((r) => r.currency === 'SYP')?.current?.id,
    );
    expect(await receiptsOf(w.day.clinic.clinicId)).toHaveLength(count);
    const saved = paid(await payOf(w, body));
    // 20 USD × 131 = 2,620 SYP for 1,500: 1,120 SYP over, given back in SYP as it is (the
    // same currency takes no rate step), at the new give rate's row.
    expect(saved.receipt.lines.find((l) => l.direction === 'in')?.rate).toBe('1');
    expect(saved.receipt.lines.find((l) => l.direction === 'out')).toMatchObject({
      amount: money('SYP', '112000'),
      rate: '129',
    });
    expect(saved.receipt.rounding).toBeNull();
    await enterRate('SYP', '130', '128');
  });
});

describe('POST /billing/payments: a payment’s own rate (criteria 8, 33)', () => {
  const body = (invoiceId: string, rate: string) => ({
    invoiceIds: [invoiceId],
    tenders: [
      { currency: 'SYP', amount: '132000', override: { rate, reasonCode: 'market_moved' } },
    ],
    changeCurrencies: ['SYP'],
  });

  it('answers 403 without billing.rates.override in the branch', async () => {
    const { invoice } = await issued(w, '09:10', [{ serviceId: w.services.implant, quantity: 1 }]);
    const res = await payOf(w, { ...body(invoice.id, '132'), changeCurrencies: [] });
    expect(res.statusCode).toBe(403);
  });

  it('refuses a rate beyond the clinic’s maximum with maxPct', async () => {
    await openSession(w, w.accountant);
    const { invoice } = await issued(w, '09:20', [{ serviceId: w.services.implant, quantity: 1 }]);
    const res = await payOf(w, body(invoice.id, '140'), w.accountant.cookie);
    expect(res.statusCode).toBe(400);
    expect(payReason(res)).toBe('override_out_of_bound');
    expect(payError(res).maxPct).toBe('3');
  });

  it('applies it to the payment and audits both rates by id and code only', async () => {
    const { invoice } = await issued(w, '09:30', [{ serviceId: w.services.implant, quantity: 1 }]);
    const sypRate = (await ratesNowOf(w)).rates.find((r) => r.currency === 'SYP')?.current?.id;
    // 50 USD at 132 SYP: 6,600 SYP exactly (instead of 6,500 at 130).
    const { receipt, invoices } = paid(
      await payOf(
        w,
        {
          invoiceIds: [invoice.id],
          tenders: [
            { currency: 'SYP', amount: '660000', override: { rate: '132', reasonCode: 'agreed' } },
          ],
        },
        w.accountant.cookie,
      ),
    );
    expect(receipt.lines).toEqual([
      expect.objectContaining({
        currency: 'SYP',
        amount: money('SYP', '660000'),
        rateId: null,
        override: { rate: '132', reasonCode: 'agreed' },
        rate: '132',
        invoiceEquivalent: money('USD', '5000'),
        baseEquivalent: money('USD', '5000'),
      }),
    ]);
    expect(invoices[0]?.state).toBe('paid');
    const [row] = (await overrideAudit(w.day.clinic.clinicId)).slice(-1);
    expect(row?.targetId).toBe(receipt.id);
    expect(row?.data).toEqual({ currency: 'SYP', reasonCode: 'agreed', rateId: sypRate });
    // The desk may too once the owner switches the key on.
    await setKey(w, w.desk, 'billing.rates.override', true);
    const { invoice: next } = await issued(w, '09:40', [{ serviceId: w.services.implant }]);
    const desk = await payOf(w, {
      invoiceIds: [next.id],
      tenders: [
        { currency: 'SYP', amount: '660000', override: { rate: '132', reasonCode: 'other' } },
      ],
    });
    expect(desk.statusCode).toBe(201);
    await setKey(w, w.desk, 'billing.rates.override', false);
  });
});

describe('POST /billing/payments: transfer or wallet (criteria 21, 40)', () => {
  it('records an SYP transfer with its reference outside the drawer’s cash, without rounding', async () => {
    const { invoice } = await issued(w, '09:50', [{ serviceId: w.services.visit }]);
    const before = await sessionNonCash(w, w.session.id);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000', nonCash: true, reference: 'حوالة 7781' }],
      }),
    );
    expect(receipt.lines).toEqual([
      expect.objectContaining({ nonCash: true, reference: 'حوالة 7781', currency: 'SYP' }),
    ]);
    expect(receipt.rounding).toBeNull();
    const moves = await movementsOf(receipt.id);
    expect(moves.map((m) => [m.kind, m.currency, m.amountMinor, m.nonCash])).toEqual([
      ['sale', 'SYP', 150000n, true],
    ]);
    expect((await sessionNonCash(w, w.session.id)) - before).toBe(150000n);
  });

  it('refuses a transfer in TRY, a transfer without a reference and a reference on cash', async () => {
    const { invoice } = await issued(w, '10:00', [{ serviceId: w.services.visit }]);
    const tender = (t: Record<string, unknown>) =>
      payOf(w, { invoiceIds: [invoice.id], tenders: [t] });
    const tr = await tender({ currency: 'TRY', amount: '20000', nonCash: true, reference: 'x' });
    expect(tr.statusCode).toBe(400);
    expect(payReason(tr)).toBe('transfer_currency');
    const bare = await tender({ currency: 'SYP', amount: '150000', nonCash: true });
    expect(payReason(bare)).toBe('transfer_reference');
    const cash = await tender({ currency: 'SYP', amount: '150000', reference: 'x' });
    expect(payReason(cash)).toBe('transfer_reference');
  });
});

describe('POST /billing/payments: several invoices, oldest first (OD-201, gap 28)', () => {
  it('works in the oldest invoice’s currency and pays each invoice in its own', async () => {
    const { patientId, invoice: older } = await issued(w, '10:10', [
      { serviceId: w.services.implant, quantity: 2 },
    ]);
    const newer = await issuedFor(w, patientId, [{ serviceId: w.services.visit }]);
    // Due: 100.00 USD + 1,500 SYP ÷ 130 = 11.54 USD = 111.54 USD.
    const preview = previewed(
      await previewOf(w, {
        invoiceIds: [newer.id, older.id],
        tenders: [{ currency: 'USD', amount: '10500' }],
      }),
    );
    expect(preview).toMatchObject({ currency: 'USD', due: money('USD', '11154') });
    const { receipt, invoices } = paid(
      await payOf(w, {
        invoiceIds: [newer.id, older.id],
        tenders: [{ currency: 'USD', amount: '10500' }],
      }),
    );
    expect(receipt).toMatchObject({ currency: 'USD', invoiceIds: [older.id, newer.id] });
    // 105.00 USD: the USD invoice in full; 5.00 USD × 130 = 650.00 SYP to the SYP invoice.
    expect(receipt.allocations).toEqual([
      { invoiceId: older.id, lineId: older.lines[0]?.id, amount: money('USD', '10000') },
      { invoiceId: newer.id, lineId: newer.lines[0]?.id, amount: money('SYP', '65000') },
    ]);
    expect(invoices.map((i) => [i.id, i.state, i.totals.paid])).toEqual([
      [older.id, 'paid', money('USD', '10000')],
      [newer.id, 'partly_paid', money('SYP', '65000')],
    ]);
    // «دفع الكل»: the rest of the SYP invoice, 850 SYP.
    const rest = paid(
      await payOf(w, { invoiceIds: [newer.id], tenders: [{ currency: 'SYP', amount: '85000' }] }),
    );
    expect(rest.invoices[0]?.state).toBe('paid');
  });

  it('refuses invoices of different patients, of different branches, or one twice', async () => {
    const { patientId, invoice: a } = await issued(w, '10:20', [{ serviceId: w.services.visit }]);
    const { invoice: b } = await issued(w, '10:30', [{ serviceId: w.services.visit }]);
    const tenders = [{ currency: 'SYP', amount: '300000' }];
    const patients = await payOf(w, { invoiceIds: [a.id, b.id], tenders });
    expect(patients.statusCode).toBe(400);
    expect(payReason(patients)).toBe('invoice_patient');
    const elsewhere = await issuedFor(w, patientId, [{ serviceId: w.services.visit }], {
      branchId: w.second,
    });
    const branches = await payOf(w, { invoiceIds: [a.id, elsewhere.id], tenders });
    expect(payReason(branches)).toBe('invoice_branch');
    const twice = await payOf(w, { invoiceIds: [a.id, a.id], tenders });
    expect(payReason(twice)).toBe('duplicate_invoice');
  });
});

describe('POST /billing/payments: the cashier’s allocation (criterion 30)', () => {
  it('replaces the order when it sums to the amount applied and names lines of the invoices', async () => {
    // 1,500 SYP + 200 TRY (650 SYP) = 2,150 SYP; 1,000 SYP paid, the cleaning first.
    const { invoice } = await issued(w, '10:40', [
      { serviceId: w.services.visit },
      { serviceId: w.services.cleaning },
    ]);
    const [visit, cleaning] = invoice.lines;
    const base = { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '100000' }] };
    const short = await payOf(w, {
      ...base,
      allocation: [{ invoiceId: invoice.id, lineId: cleaning?.id ?? '', amount: '65000' }],
    });
    expect(short.statusCode).toBe(400);
    expect(payReason(short)).toBe('allocation_sum');
    const { invoice: other } = await issued(w, '10:50', [{ serviceId: w.services.visit }]);
    const foreignLine = await payOf(w, {
      ...base,
      allocation: [{ invoiceId: invoice.id, lineId: other.lines[0]?.id ?? '', amount: '100000' }],
    });
    expect(payReason(foreignLine)).toBe('allocation_line');
    const over = await payOf(w, {
      ...base,
      allocation: [{ invoiceId: invoice.id, lineId: cleaning?.id ?? '', amount: '100000' }],
    });
    expect(payReason(over)).toBe('allocation_line');
    const { receipt } = paid(
      await payOf(w, {
        ...base,
        allocation: [
          { invoiceId: invoice.id, lineId: cleaning?.id ?? '', amount: '65000' },
          { invoiceId: invoice.id, lineId: visit?.id ?? '', amount: '35000' },
        ],
      }),
    );
    const stored = await allocationsOf(receipt.id);
    expect(stored.map((a) => [a.invoiceLineId, a.amountMinor])).toEqual([
      [cleaning?.id, 65000n],
      [visit?.id, 35000n],
    ]);
    // A-12-02: choosing which doctor's line is paid leaves its trace, ids only; the order taken by
    // itself does not.
    const audit = await auditOf(w.day.clinic.clinicId, 'billing.allocation_chosen');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      actorId: w.desk.userId,
      targetId: receipt.id,
      data: { lines: 2, lineIds: [cleaning?.id, visit?.id] },
    });
  });

  it('gives a hand-computed month of collections per doctor and service', async () => {
    const tenant = w.day.clinic.clinicId;
    const before = await collectionsByDoctor(workerDatabaseName(), tenant);
    // Doctor A: 1,500 SYP «معاينة» + 200 TRY «تنظيف» (650 SYP), paid 1,800 SYP: 1,500 + 300.
    const { invoice: one } = await issued(w, '11:00', [
      { serviceId: w.services.visit },
      { serviceId: w.services.cleaning },
    ]);
    paid(
      await payOf(w, { invoiceIds: [one.id], tenders: [{ currency: 'SYP', amount: '180000' }] }),
    );
    // Doctor B: «زرعة» 50 USD, paid in full; and «معاينة» 1,500 SYP, paid 1,000 SYP.
    const { invoice: two } = await issued(w, '11:00', [{ serviceId: w.services.implant }], {
      doctor: w.otherDoctor,
    });
    paid(await payOf(w, { invoiceIds: [two.id], tenders: [{ currency: 'USD', amount: '5000' }] }));
    const { invoice: three } = await issued(w, '11:10', [{ serviceId: w.services.visit }], {
      doctor: w.otherDoctor,
    });
    paid(
      await payOf(w, { invoiceIds: [three.id], tenders: [{ currency: 'SYP', amount: '100000' }] }),
    );
    const after = await collectionsByDoctor(workerDatabaseName(), tenant);
    const delta = (doctor: string, service: string, currency: string) =>
      (after.get(`${doctor}|${service}|${currency}`) ?? 0n) -
      (before.get(`${doctor}|${service}|${currency}`) ?? 0n);
    const a = w.doctor.membershipId;
    const b = w.otherDoctor.membershipId;
    expect(delta(a, w.services.visit, 'SYP')).toBe(150000n);
    expect(delta(a, w.services.cleaning, 'SYP')).toBe(30000n);
    expect(delta(b, w.services.implant, 'USD')).toBe(5000n);
    expect(delta(b, w.services.visit, 'SYP')).toBe(100000n);
  });
});

describe('no rate today (OD-202, criterion 39) — last: it moves today’s TRY rate to yesterday', () => {
  it('takes the invoice currency at its snapshot rate and refuses the other currencies', async () => {
    const { invoice: tryInvoice } = await issued(w, '11:20', [{ serviceId: w.services.cleaning }]);
    const { invoice: sypInvoice } = await issued(w, '11:30', [{ serviceId: w.services.visit }]);
    await moveRateToYesterday(workerDatabaseName(), w.day.clinic.clinicId, 'TRY');
    const now = await ratesNowOf(w);
    expect(now.rates.find((r) => r.currency === 'TRY')?.state).toBe('none_today');
    // The TRY invoice in TRY: its base equivalent at the invoice's snapshot (40 per USD).
    const preview = previewed(
      await previewOf(w, {
        invoiceIds: [tryInvoice.id],
        tenders: [{ currency: 'TRY', amount: '10000' }],
      }),
    );
    expect(preview.remainderIn).toEqual([money('TRY', '10000')]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [tryInvoice.id],
        tenders: [{ currency: 'TRY', amount: '20000' }],
      }),
    );
    expect(receipt.lines[0]).toMatchObject({
      currency: 'TRY',
      rate: '40',
      baseEquivalent: money('USD', '500'),
    });
    expect((await linesOfReceipt(receipt.id))[0]?.rateId).not.toBeNull();
    // A USD tender on a TRY invoice, and a TRY tender on an SYP invoice: no rate today for TRY.
    const { invoice: tryAgain } = await issued(w, '11:40', [{ serviceId: w.services.cleaning }]);
    const usd = await payOf(w, {
      invoiceIds: [tryAgain.id],
      tenders: [{ currency: 'USD', amount: '500' }],
    });
    expect(usd.statusCode).toBe(409);
    expect(payError(usd)).toMatchObject({ code: 'no_rate_today', currency: 'TRY' });
    const tr = await payOf(w, {
      invoiceIds: [sypInvoice.id],
      tenders: [{ currency: 'TRY', amount: '20000' }],
    });
    expect(payError(tr)).toMatchObject({ code: 'no_rate_today', currency: 'TRY' });
    // The SYP invoice's remainder leaves TRY out.
    const left = previewed(
      await previewOf(w, {
        invoiceIds: [sypInvoice.id],
        tenders: [{ currency: 'SYP', amount: '50000' }],
      }),
    );
    expect(left.remainderIn.map((m) => m.currency)).toEqual(['SYP', 'USD']);
  });
});
