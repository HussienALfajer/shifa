// Spec A-06 criteria 30, 47 (slice A-06-06; contract row «الإيصال» print data): a receipt read back
// as it was saved; its print data at 58 mm, 80 mm and A5 against hand-computed receipts (a part
// payment with today's equivalents of what is left, change in the invoice's currency, two
// invoices in two currencies worked in the oldest one's); `copy` on any second print, kept on the
// receipt; another branch's member, a doctor not the patient's and another clinic get 404; a
// zero-total invoice is paid at issue with no receipt; the Z report's receipt count and rounding.
import { randomUUID } from 'node:crypto';
import { SessionDay, ZReport } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY } from '../queue/support.ts';
import { activeMember } from '../team/support.ts';
import { issueOf, openOf, parsed, putOf, visitOf } from './invoices-support.ts';
import {
  get,
  issued,
  issuedFor,
  money,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  post,
  printBody,
  printOf,
  receiptBody,
  receiptOf,
  receiptsOf,
} from './payments-support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_84);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const footer = [
  { currency: 'SYP', receive: '130', give: '128' },
  { currency: 'TRY', receive: '40', give: '39.5' },
];

describe('GET /billing/receipts/:id', () => {
  it('answers the receipt as the payment saved it, copy false before any print', async () => {
    const { invoice } = await issued(w, '09:00', [{ serviceId: w.services.implant }]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'USD', amount: '5000' }],
      }),
    );
    const read = receiptBody(await receiptOf(w, receipt.id));
    expect(read).toEqual(receipt);
    expect(read.copy).toBe(false);
    // The doctor of the patient reads it too (billing.view, own patients).
    expect((await receiptOf(w, receipt.id, w.doctor.cookie)).statusCode).toBe(200);
  });
});

describe('GET /billing/receipts/:id/print', () => {
  it('prints a part payment with what is left and its equivalents; a second print is a copy', async () => {
    const { patientId, invoice } = await issued(w, '09:10', [{ serviceId: w.services.implant }]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [
          { currency: 'USD', amount: '2000' },
          { currency: 'TRY', amount: '40000' },
        ],
      }),
    );
    const first = printBody(await printOf(w, receipt.id, '80'));
    // 50 USD owed; 20 USD + 400 TRY ÷ 40 = 10 USD paid; 20 USD left: × 130 = 2,600 SYP and
    // × 40 = 800 TRY today.
    expect(first).toMatchObject({
      width: '80',
      title: 'receipt',
      number: receipt.number,
      provisionalNumber: null,
      invoiceNumbers: [invoice.number],
      at: receipt.at,
      patient: { id: patientId },
      reasonCode: null,
      items: [{ name: 'زرعة', amount: money('USD', '5000'), converted: null }],
      total: money('USD', '5000'),
      tenders: [
        {
          currency: 'USD',
          amount: money('USD', '2000'),
          rate: '1',
          rateKind: 'receive',
          invoiceEquivalent: money('USD', '2000'),
          nonCash: false,
          reference: null,
        },
        {
          currency: 'TRY',
          amount: money('TRY', '40000'),
          rate: '40',
          rateKind: 'receive',
          invoiceEquivalent: money('USD', '1000'),
          nonCash: false,
          reference: null,
        },
      ],
      change: [],
      rounding: null,
      nextInstallment: null,
      toCredit: null,
      credit: null,
      offline: null,
      copy: null,
    });
    expect(first.remaining?.amount).toEqual(money('USD', '2000'));
    expect(first.remaining?.equivalents.items).toEqual([
      money('SYP', '260000'),
      money('TRY', '80000'),
    ]);
    expect(first.remaining?.equivalents.ratesAt).toEqual(expect.any(String));
    expect(first.clinicName.length).toBeGreaterThan(0);
    expect(first.branchName.length).toBeGreaterThan(0);
    expect(first.cashierName).toEqual(receipt.cashierName);
    expect(
      first.ratesFooter.map(({ currency, receive, give }) => ({ currency, receive, give })),
    ).toEqual(footer);
    expect(typeof first.sypDisplay).toBe('boolean');
    // Any later print, at any width, is a copy («نسخة»); the receipt keeps it.
    for (const width of ['58', 'a5'] as const) {
      const again = printBody(await printOf(w, receipt.id, width));
      expect(again.width).toBe(width);
      expect(again.copy?.printedAt).toEqual(expect.any(String));
      expect({ ...again, width: '80', copy: null }).toEqual(first);
    }
    expect(receiptBody(await receiptOf(w, receipt.id)).copy).toBe(true);
  });

  it('prints change given back in the invoice’s currency', async () => {
    const { invoice } = await issued(w, '09:20', [{ serviceId: w.services.visit }]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'USD', amount: '2000' }],
        changeCurrencies: ['SYP'],
      }),
    );
    // 20 USD × 130 = 2,600 SYP for 1,500: 1,100 SYP back, in SYP as it is.
    const print = printBody(await printOf(w, receipt.id, '58'));
    expect(print).toMatchObject({
      width: '58',
      total: money('SYP', '150000'),
      tenders: [
        {
          currency: 'USD',
          amount: money('USD', '2000'),
          rate: '1',
          rateKind: 'receive',
          invoiceEquivalent: money('SYP', '260000'),
        },
      ],
      change: [
        {
          currency: 'SYP',
          amount: money('SYP', '110000'),
          rate: '128',
          rateKind: 'give',
          invoiceEquivalent: money('SYP', '110000'),
          nonCash: false,
          reference: null,
        },
      ],
      rounding: null,
      remaining: null,
      copy: null,
    });
  });

  it('prints two invoices in two currencies in the oldest one’s, the other converted', async () => {
    const { patientId, invoice: older } = await issued(w, '09:30', [
      { serviceId: w.services.visit },
    ]);
    const newer = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [newer.id, older.id],
        tenders: [{ currency: 'SYP', amount: '800000' }],
      }),
    );
    // 1,500 SYP + 50 USD × 130 = 6,500 SYP: 8,000 SYP, paid exactly.
    const print = printBody(await printOf(w, receipt.id, 'a5'));
    expect(print).toMatchObject({
      width: 'a5',
      invoiceNumbers: [older.number, newer.number],
      items: [
        { name: 'معاينة', amount: money('SYP', '150000'), converted: null },
        {
          name: 'زرعة',
          amount: money('USD', '5000'),
          converted: { amount: money('SYP', '650000'), rate: '130' },
        },
      ],
      total: money('SYP', '800000'),
      tenders: [
        {
          currency: 'SYP',
          amount: money('SYP', '800000'),
          rate: '130',
          rateKind: 'receive',
          invoiceEquivalent: money('SYP', '800000'),
        },
      ],
      change: [],
      rounding: null,
      remaining: null,
    });
  });

  it('answers 404 to another branch’s member, a doctor not the patient’s and another clinic', async () => {
    const { invoice } = await issued(w, '09:40', [{ serviceId: w.services.implant }]);
    const { receipt } = paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '5000' }] }),
    );
    const elsewhere = await activeMember(w.day.world, w.day.clinic, [
      { role: 'receptionist', branchId: w.second },
    ]);
    for (const cookie of [elsewhere.cookie, w.otherDoctor.cookie, w.foreign.owner.cookie]) {
      expect((await receiptOf(w, receipt.id, cookie)).statusCode).toBe(404);
      expect((await printOf(w, receipt.id, '80', cookie)).statusCode).toBe(404);
    }
    expect((await receiptOf(w, randomUUID())).statusCode).toBe(404);
    // A refused read is no print: the first own print is not a copy.
    expect(printBody(await printOf(w, receipt.id, '80')).copy).toBeNull();
  });
});

describe('a zero-total invoice (criterion 30)', () => {
  it('is paid at issue, with no receipt', async () => {
    const before = (await receiptsOf(w.day.clinic.clinicId)).length;
    const { patientId } = await visitOf(w, '10:00', w.doctor);
    const draft = parsed(
      await openOf(w, { patientId, doctorMemberId: w.doctor.membershipId }),
      201,
    );
    const free = parsed(
      await putOf(
        w,
        draft,
        {
          lines: [{ serviceId: w.services.visit, quantity: 1 }],
          discount: { kind: 'percent', value: '100' },
          discountReasonCode: 'relative_or_staff',
        },
        w.accountant.cookie,
      ),
    );
    expect(free.totals.total).toEqual(money('SYP', '0'));
    const done = parsed(await issueOf(w, free));
    expect(done).toMatchObject({
      state: 'paid',
      totals: { total: money('SYP', '0'), balance: money('SYP', '0') },
      payments: [],
    });
    expect(done.number).not.toBeNull();
    expect((await receiptsOf(w.day.clinic.clinicId)).length).toBe(before);
  });
});

describe('the session’s receipts and rounding (criterion 39)', () => {
  it('counts the receipts and sums their rounding on the Z report and the day', async () => {
    const own = await openSession(w, w.accountant);
    const { invoice } = await issued(w, '10:10', [{ serviceId: w.services.implant, quantity: 8 }]);
    // The 400 USD story: 200 USD + 4,000 TRY + 18,000 SYP, change 38 USD and 60 SYP, the clinic
    // gives a cent (rounding −0.01 USD). Drawer: SYP +17,940, TRY +4,000, USD +162.
    const { receipt } = paid(
      await payOf(
        w,
        {
          invoiceIds: [invoice.id],
          tenders: [
            { currency: 'USD', amount: '20000' },
            { currency: 'TRY', amount: '400000' },
            { currency: 'SYP', amount: '1800000' },
          ],
          changeCurrencies: ['USD', 'SYP'],
        },
        w.accountant.cookie,
      ),
    );
    expect(receipt.sessionId).toBe(own.id);
    expect(receipt.rounding).toEqual(money('USD', '-1'));
    const count = await post(
      w.day.world.app,
      `/billing/sessions/${own.id}/count`,
      {
        commandId: randomUUID(),
        counts: [
          { currency: 'SYP', amount: '2294000' },
          { currency: 'TRY', amount: '500000' },
          { currency: 'USD', amount: '26200' },
        ],
      },
      w.accountant.cookie,
    );
    expect(count.statusCode).toBe(200);
    const zRes = await get(
      w.day.world.app,
      `/billing/sessions/${own.id}/z-report?width=80`,
      w.accountant.cookie,
    );
    expect(zRes.statusCode).toBe(200);
    expect(ZReport.parse(zRes.json())).toMatchObject({
      sessionId: own.id,
      state: 'closed',
      receiptCount: 1,
      roundingTotal: money('USD', '-1'),
    });
    // The branch's day: every other receipt of this file came out even.
    const dayRes = await get(
      w.day.world.app,
      `/billing/sessions?branchId=${w.branchId}&date=${DAY}`,
      w.owner,
    );
    expect(dayRes.statusCode).toBe(200);
    expect(SessionDay.parse(dayRes.json()).roundingTotal).toEqual(money('USD', '-1'));
  });
});
