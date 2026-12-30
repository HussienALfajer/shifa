// Fixtures of the A-06 prints (slice A-06-12; sheet `A06SheetReceipt`; criteria 25, 31, 47): a
// receipt's, the A5 invoice's and the Z report's print data as the routes answer them, after the
// spec's worked example (10 USD and 800 SYP on 2,226.25 SYP, 30 SYP back, 3.75 rounding). Typed
// from the contracts. Synthetic names only (`@shifa/testing`, through a06-support).
import type { Schemas } from '@shifa/api-client-ts';
import { ACCOUNTANT, at, CASHIER, CLINIC_NAME, DOCTOR, ID, PATIENT_A } from './a06-support.ts';

export type ReceiptPrint = Schemas['ReceiptPrint'];
export type InvoicePrint = Schemas['InvoicePrint'];
export type ZReport = Schemas['ZReport'];

type Cur = 'SYP' | 'TRY' | 'USD';
const m = (currency: Cur, minor: string) => ({ currency, minor });
const TZ = 'Asia/Damascus';
const RATES: ReceiptPrint['ratesFooter'] = [
  { currency: 'USD', receive: '145.25', give: '144.50', at: at('09:05') },
  { currency: 'TRY', receive: '3.47', give: '3.45', at: at('08:40') },
];
const PATIENT = { id: ID(71), displayName: PATIENT_A, fileNumber: 10233 };

export function receiptPrint(extra: Partial<ReceiptPrint> = {}): ReceiptPrint {
  return {
    width: '80',
    clinicName: CLINIC_NAME,
    branding: { printedName: CLINIC_NAME, logo: null },
    branchName: 'فرع الشهباء',
    timeZone: TZ,
    title: 'receipt',
    number: '2026-000185',
    provisionalNumber: null,
    invoiceNumbers: ['2026-000184'],
    at: at('10:52'),
    cashierName: CASHIER,
    patient: PATIENT,
    reasonCode: null,
    items: [
      { name: 'معاينة', amount: m('SYP', '150000'), converted: null },
      {
        name: 'صورة شعاعية ذروية',
        amount: m('USD', '500'),
        converted: { amount: m('SYP', '72625'), rate: '145.25' },
      },
    ],
    total: m('SYP', '222625'),
    tenders: [
      {
        currency: 'USD',
        amount: m('USD', '1000'),
        rate: '145.25',
        rateKind: 'receive',
        invoiceEquivalent: m('SYP', '145250'),
        nonCash: false,
        reference: null,
      },
      {
        currency: 'SYP',
        amount: m('SYP', '80000'),
        rate: '1',
        rateKind: 'receive',
        invoiceEquivalent: m('SYP', '80000'),
        nonCash: false,
        reference: null,
      },
    ],
    change: [
      {
        currency: 'SYP',
        amount: m('SYP', '-3000'),
        rate: '1',
        rateKind: 'give',
        invoiceEquivalent: m('SYP', '-3000'),
        nonCash: false,
        reference: null,
      },
    ],
    rounding: m('SYP', '-375'),
    remaining: null,
    nextInstallment: null,
    toCredit: null,
    credit: null,
    ratesFooter: RATES,
    offline: null,
    copy: null,
    sypDisplay: false,
    optIn: null,
    ...extra,
  };
}

export function invoicePrint(extra: Partial<InvoicePrint> = {}): InvoicePrint {
  return {
    clinicName: CLINIC_NAME,
    branding: { printedName: CLINIC_NAME, logo: null },
    branchName: 'فرع الشهباء',
    number: '2026-000171',
    provisionalNumber: null,
    state: 'partly_paid',
    issuedAt: at('10:00'),
    timeZone: TZ,
    patient: PATIENT,
    doctor: { memberId: ID(80), name: DOCTOR },
    lines: [
      {
        name: 'زرعة سنية',
        unitPrice: m('USD', '40000'),
        quantity: 1,
        discount: null,
        total: m('USD', '40000'),
      },
      {
        name: 'تنظيف',
        unitPrice: m('USD', '1000'),
        quantity: 2,
        discount: null,
        total: m('USD', '2000'),
      },
    ],
    totals: {
      subtotal: m('USD', '42000'),
      discount: m('USD', '0'),
      total: m('USD', '42000'),
      paid: m('USD', '20000'),
      balance: m('USD', '22000'),
      baseTotal: m('USD', '42000'),
    },
    reduced: null,
    equivalents: { items: [m('SYP', '3195500'), m('TRY', '919600')], ratesAt: at('09:05') },
    plan: {
      id: ID(64),
      currency: 'USD',
      downPayment: { amount: m('USD', '20000'), paidReceiptId: ID(90) },
      installments: [
        {
          id: ID(65),
          dueDate: '2027-01-02',
          amount: m('USD', '22000'),
          state: 'upcoming',
          overdueDays: 0,
          paid: m('USD', '0'),
          reminder: null,
        },
      ],
      version: 1,
      reminders: { on: true, clinicOn: true },
    },
    ratesFooter: RATES,
    sypDisplay: false,
    copy: null,
    ...extra,
  };
}

export function zReport(extra: Partial<ZReport> = {}): ZReport {
  const c = (
    currency: Cur,
    [float, sales, refunds, expenses, safe, expected, counted, difference]: string[],
  ) => ({
    currency,
    float: m(currency, float ?? '0'),
    sales: m(currency, sales ?? '0'),
    refunds: m(currency, refunds ?? '0'),
    expenses: m(currency, expenses ?? '0'),
    safeDeposits: m(currency, safe ?? '0'),
    floatAdjustments: m(currency, '0'),
    doctorPayouts: m(currency, '0'),
    expected: m(currency, expected ?? '0'),
    counted: m(currency, counted ?? '0'),
    difference: m(currency, difference ?? '0'),
  });
  return {
    width: '80',
    clinicName: CLINIC_NAME,
    branchName: 'فرع الشهباء',
    cashierName: CASHIER,
    timeZone: TZ,
    sessionId: ID(40),
    state: 'closed',
    openedAt: at('08:32'),
    countedAt: at('17:40'),
    closedAt: at('17:52'),
    perCurrency: [
      c('SYP', ['500000', '1422000', '73000', '150000', '1000000', '699000', '698000', '-1000']),
      c('USD', ['5000', '23000', '1000', '0', '20000', '7000', '7000', '0']),
      c('TRY', ['50000', '170000', '0', '0', '0', '220000', '218000', '-2000']),
    ],
    approval: {
      byName: ACCOUNTANT,
      at: at('17:52'),
      note: 'باقٍ أُعطي مرتين',
      currencies: ['TRY'],
    },
    // Below zero: what the cash units gave away (above it, what they kept).
    roundingTotal: m('SYP', '-1240'),
    nonCash: m('SYP', '222625'),
    receiptCount: 23,
    ratesFooter: RATES,
    ...extra,
  };
}
