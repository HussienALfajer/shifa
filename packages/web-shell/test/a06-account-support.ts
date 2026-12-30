// Fixtures of the plan, refund and void dialogs and the patient's balance card (slice A-06-11b;
// drawings `A06Plan`, `A06Balance`): an invoice of 400 USD to put on a plan, a 1,500 TRY invoice
// with a plan and an overdue installment, the spec's worked invoice paid (10 USD and 800 SYP in,
// 30 SYP back) to refund or void, the routes' answers typed from the contracts, and helpers to
// open the drawer without the payment dialog in the way. Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import { ID as CHART_ID, chart, DOCTORS, FIELDS, READS } from './a03-support.ts';
import { invoice, invoiceApi, openFromDueList } from './a06-invoice-support.ts';
import { at, buttonNamed, DOCTOR, ID, must } from './a06-support.ts';
import { click, flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

export type Invoice = Schemas['Invoice'];
export type Plan = Schemas['Plan'];
export type RefundPreview = Schemas['RefundPreview'];
export type RefundResult = Schemas['RefundResult'];
export type PatientBalance = Schemas['PatientBalance'];
export type PatientMovements = Schemas['PatientMovements'];

export const PLAN_ID = ID(64);
export const CHART = CHART_ID(43);

const usd = (minor: string) => ({ currency: 'USD' as const, minor });
const tl = (minor: string) => ({ currency: 'TRY' as const, minor });
const syp = (minor: string) => ({ currency: 'SYP' as const, minor });

/** A 400 USD implant, issued, nothing paid: the plan's starting point (`planNew`). */
export function implant(extra: Partial<Invoice> = {}): Invoice {
  return invoice({
    number: '2026-000171',
    currency: 'USD',
    totals: {
      subtotal: usd('40000'),
      discount: usd('0'),
      total: usd('40000'),
      paid: usd('0'),
      balance: usd('40000'),
      baseTotal: usd('40000'),
    },
    equivalents: { items: [], ratesAt: null },
    ...extra,
  });
}

const installment = (
  n: number,
  dueDate: string,
  minor: string,
  extra: Partial<Plan['installments'][number]> = {},
) => ({
  id: ID(65 + n),
  dueDate,
  amount: tl(minor),
  state: 'upcoming' as const,
  overdueDays: 0,
  paid: tl('0'),
  reminder: null,
  ...extra,
});

/** 1,500 TRY on a plan: 300 down (paid), three of 400, the first 9 days late (`planView`). */
export function onPlan(extra: Partial<Invoice> = {}): Invoice {
  return invoice({
    number: '2026-000098',
    state: 'partly_paid',
    currency: 'TRY',
    currencyLocked: true,
    lockReason: 'payment',
    totals: {
      subtotal: tl('150000'),
      discount: tl('0'),
      total: tl('150000'),
      paid: tl('30000'),
      balance: tl('120000'),
      baseTotal: usd('3589'),
    },
    equivalents: { items: [usd('2871'), syp('417000')], ratesAt: at('09:05') },
    payments: [
      {
        receiptId: ID(91),
        number: '2026-000099',
        at: at('09:10', '2026-11-02'),
        amount: tl('30000'),
        kind: 'payment',
      },
    ],
    plan: {
      id: PLAN_ID,
      currency: 'TRY',
      downPayment: { amount: tl('30000'), paidReceiptId: ID(91) },
      installments: [
        installment(1, '2026-11-23', '40000', { state: 'overdue', overdueDays: 9 }),
        installment(2, '2026-12-23', '40000'),
        installment(3, '2027-01-23', '40000'),
      ],
      version: 1,
      reminders: { on: true, clinicOn: true },
    },
    version: 6,
    ...extra,
  });
}

/** The worked invoice, paid: 10 USD and 800 SYP in, 30 SYP back (`refundFull`, `voidPaid`). */
export function paidInvoice(extra: Partial<Invoice> = {}): Invoice {
  const inv = invoice();
  return invoice({
    state: 'paid',
    currencyLocked: true,
    lockReason: 'payment',
    totals: { ...inv.totals, paid: syp('222625'), balance: syp('0') },
    payments: [
      {
        receiptId: ID(90),
        number: '2026-000185',
        at: at('10:40'),
        amount: syp('222625'),
        kind: 'payment',
      },
    ],
    version: 4,
    ...extra,
  });
}

export function refundPreview(extra: Partial<RefundPreview> = {}): RefundPreview {
  const out = (currency: 'USD' | 'SYP', minor: string, rate: string) => ({
    direction: 'out' as const,
    currency,
    amount: { currency, minor },
    rateId: null,
    override: null,
    rate,
    rateKind: 'give' as const,
    invoiceEquivalent: syp('0'),
    baseEquivalent: usd('0'),
    how: null,
    nonCash: false,
    reference: null,
    credit: false,
  });
  return {
    cap: { base: usd('1530'), perCurrency: [usd('1000'), syp('77000')] },
    to: 'cash',
    lines: [out('USD', '1000', '1'), out('SYP', '77000', '144.50')],
    total: usd('1530'),
    toCredit: null,
    drawerShort: [],
    sypOffer: null,
    ...extra,
  };
}

export function refunded(inv: Invoice = paidInvoice()): RefundResult {
  return {
    receipt: {
      id: ID(92),
      number: '2026-000186',
      provisionalNumber: null,
      kind: 'refund',
      invoiceIds: [inv.id],
      patientId: inv.patient.id,
      branchId: inv.branchId,
      sessionId: ID(40),
      cashierName: null,
      at: at('11:00'),
      currency: 'USD',
      lines: refundPreview().lines,
      rounding: null,
      toCredit: null,
      allocations: [],
      offline: false,
      copy: false,
      reasonCode: 'not_provided',
      refundsReceiptId: ID(90),
    },
    invoice: {
      ...inv,
      state: 'issued',
      totals: { ...inv.totals, paid: syp('0'), balance: inv.totals.total },
      version: inv.version + 1,
    },
  };
}

/** The routes of the three dialogs over an invoice, with the member's drawer open or not. */
export function accountApi(
  role: Parameters<typeof invoiceApi>[0],
  inv: Invoice,
  opts: { open?: boolean } = {},
): FakeApi {
  const api = invoiceApi(role, { inv, ...(opts.open === undefined ? {} : { open: opts.open }) });
  api.answers[`/api/billing/invoices/${inv.id}/plan`] = (body) => {
    const sent = body as {
      downPayment: string;
      installments: { dueDate: string; amount: string }[];
    };
    const money = (minor: string) => ({ currency: inv.currency, minor });
    return json(200, {
      ...inv,
      plan: {
        id: PLAN_ID,
        currency: inv.currency,
        downPayment: { amount: money(sent.downPayment), paidReceiptId: null },
        installments: sent.installments.map((i, n) => installment(n, i.dueDate, i.amount)),
        version: 1,
      },
      version: inv.version + 1,
    });
  };
  api.answers['/api/billing/refunds/preview'] = () => json(200, refundPreview());
  api.answers['/api/billing/refunds'] = () => json(201, refunded(inv));
  api.answers[`/api/billing/invoices/${inv.id}/void`] = () =>
    json(200, {
      invoice: {
        ...inv,
        state: 'voided',
        voided: {
          at: at('11:05'),
          byName: DOCTOR,
          reasonCode: 'wrong_service',
          note: null,
          replacedById: null,
        },
        version: inv.version + 1,
      },
      replacement: null,
    });
  return api;
}

/** «بانتظار الدفع اليوم», then the invoice's row: the drawer, with the payment dialog put away. */
export async function openInvoice(api: FakeApi): Promise<HTMLElement> {
  const root = await openFromDueList(api, '2026-000181');
  const pay = document.querySelector<HTMLElement>('[data-testid="pay-dialog"]');
  if (pay) {
    await click(buttonNamed(pay, 'إلغاء'));
    await flush(50);
  }
  return root;
}

/** The drawer's «المزيد», then the item that reads `words`. */
export async function moreAction(words: string): Promise<void> {
  const drawer = must(document.querySelector<HTMLElement>('[data-testid="invoice-drawer"]'));
  await click(buttonNamed(drawer, 'المزيد'));
  await flush(20);
  const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
    m.textContent.includes(words),
  );
  await click(must(item, `menu item ${words}`));
  await flush(80);
}

export const dialogNamed = (testId: string) =>
  must(document.querySelector<HTMLElement>(`[data-testid="${testId}"]`), testId);

// ── «حساب المريض» ────────────────────────────────────────────────────────────────────────────

const owed = (amount: { currency: 'USD' | 'SYP' | 'TRY'; minor: string }, eq: string[]) => ({
  amount,
  equivalents: {
    items: eq.map((e) => {
      const [currency, minor] = e.split(':') as ['USD' | 'SYP' | 'TRY', string];
      return { currency, minor };
    }),
    ratesAt: at('09:05'),
  },
});

export const OLD_INVOICE = ID(72);
export const NEW_INVOICE = ID(73);

/** Owes 200 USD and 750 SYP on two invoices, the USD one on a plan (`owes`). */
export function balance(extra: Partial<PatientBalance> = {}): PatientBalance {
  return {
    patientId: CHART,
    owes: [owed(usd('20000'), ['SYP:2905000', 'TRY:836000']), owed(syp('75000'), ['USD:516'])],
    credit: { amount: usd('0'), equivalents: { items: [], ratesAt: null }, since: null },
    nextInstallment: {
      invoiceId: OLD_INVOICE,
      dueDate: '2027-01-02',
      amount: usd('20000'),
      state: 'upcoming',
      overdueDays: 0,
    },
    approxTotalBase: usd('20516'),
    openInvoices: [
      {
        id: OLD_INVOICE,
        number: '2026-000171',
        issuedAt: at('09:40'),
        doctor: { name: DOCTOR },
        planName: null,
        total: usd('40000'),
        balance: usd('20000'),
        state: 'partly_paid',
      },
      {
        id: NEW_INVOICE,
        number: '2026-000190',
        issuedAt: at('10:46', '2026-12-11'),
        doctor: { name: DOCTOR },
        planName: null,
        total: syp('75000'),
        balance: syp('75000'),
        state: 'issued',
      },
    ],
    hasInvoices: true,
    ...extra,
  };
}

export const CREDIT_5 = {
  amount: usd('500'),
  equivalents: { items: [syp('72625')], ratesAt: at('09:05') },
  since: at('11:15', '2026-11-25'),
};

export const CLEAR: Partial<PatientBalance> = {
  owes: [],
  nextInstallment: null,
  approxTotalBase: null,
  openInvoices: [],
};

export function movements(extra: Partial<PatientMovements> = {}): PatientMovements {
  const move = (
    n: number,
    kind: PatientMovements['items'][number]['kind'],
    number: string,
    amount: { currency: 'USD' | 'SYP'; minor: string },
    when: string,
  ) => ({ at: when, kind, number, amount, byName: DOCTOR, ref: ID(80 + n) });
  return {
    items: [
      move(1, 'invoice', '2026-000190', syp('75000'), at('10:46', '2026-12-11')),
      move(2, 'receipt', '2026-000172', usd('20000'), at('09:44')),
      move(3, 'invoice', '2026-000171', usd('40000'), at('09:40')),
    ],
    nextCursor: null,
    ...extra,
  };
}

/** A03's chart routes, answered for a billing member, with the balance and movements. */
export function chartApi(
  role: Parameters<typeof invoiceApi>[0],
  opts: { balance?: () => Response | Promise<Response>; movements?: PatientMovements } = {},
): FakeApi {
  const api = invoiceApi(role);
  api.answers['/api/patients/doctors'] = () => json(200, DOCTORS);
  api.answers['/api/patients/fields'] = () => json(200, FIELDS);
  api.answers['/api/patients/family'] = () => json(200, { holder: null, members: [] });
  api.answers[`/api/patients/${CHART}`] = () => json(200, chart());
  api.answers[`/api/patients/${CHART}/reads`] = () => json(200, READS);
  api.answers[`/api/billing/patients/${CHART}/balance`] =
    opts.balance ?? (() => json(200, balance()));
  api.answers[`/api/billing/patients/${CHART}/movements`] = () =>
    json(200, opts.movements ?? movements());
  return api;
}

/** «الفواتير» of the chart. */
export const CHART_PATH = `/patients/${CHART}?tab=billing`;

export const balanceCard = () =>
  must(document.querySelector<HTMLElement>('[data-testid="balance-card"]'), 'balance card');
export const movementsCard = () =>
  must(document.querySelector<HTMLElement>('[data-testid="movements-card"]'), 'movements card');
