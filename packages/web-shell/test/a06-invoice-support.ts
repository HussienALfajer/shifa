// Fixtures of the invoice drawer and the payment dialog (slice A-06-11a; drawings `A06Invoice`,
// `A06Pay`): the spec's worked invoice (a consultation at 1,500 SYP and a USD-priced line at 5 USD,
// converted at 145.25: 2,226.25 SYP), the routes' answers typed from the contracts, and helpers to
// open the drawer from «بانتظار الدفع اليوم». Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import {
  at,
  BILLING,
  billingApi,
  context,
  DOCTOR,
  ID,
  openPage,
  PATIENT_A,
  SHAHBA,
  SYP_RATE,
  unpaid,
} from './a06-support.ts';
import { click, flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

export type Invoice = Schemas['Invoice'];
export type PaymentPreview = Schemas['PaymentPreview'];
export type PaymentResult = Schemas['PaymentResult'];

export const INVOICE_ID = ID(61);
export const DRAFT_ID = ID(62);
export const PATIENT_ID = ID(71);
export const DOCTOR_ID = ID(80);

const syp = (minor: string) => ({ currency: 'SYP' as const, minor });

export function invoice(extra: Partial<Invoice> = {}): Invoice {
  return {
    id: INVOICE_ID,
    number: '2026-000184',
    provisionalNumber: null,
    state: 'issued',
    patient: { id: PATIENT_ID, displayName: PATIENT_A, fileNumber: 10233 },
    branchId: SHAHBA,
    doctor: { memberId: DOCTOR_ID, name: DOCTOR },
    appointmentId: null,
    currency: 'SYP',
    currencyLocked: false,
    lockReason: null,
    lines: [
      {
        id: ID(51),
        serviceId: ID(52),
        name: 'معاينة',
        source: 'appointment_type',
        priceSource: 'clinic',
        unitPrice: syp('150000'),
        quantity: 1,
        discount: null,
        converted: null,
        total: syp('150000'),
        labCost: null,
        doctorMemberId: DOCTOR_ID,
        addedByMemberId: null,
        treatment: null,
        teeth: [],
      },
      {
        id: ID(53),
        serviceId: ID(54),
        name: 'تصوير شعاعي',
        source: 'price_list',
        priceSource: 'branch',
        unitPrice: { currency: 'USD', minor: '500' },
        quantity: 1,
        discount: null,
        converted: { amount: syp('72625'), rateId: SYP_RATE.id, rate: '145.25' },
        total: syp('72625'),
        labCost: null,
        doctorMemberId: DOCTOR_ID,
        addedByMemberId: null,
        treatment: null,
        teeth: [],
      },
    ],
    discount: null,
    discountReasonCode: null,
    totals: {
      subtotal: syp('222625'),
      discount: syp('0'),
      total: syp('222625'),
      paid: syp('0'),
      balance: syp('222625'),
      baseTotal: { currency: 'USD', minor: '1533' },
    },
    equivalents: {
      items: [
        { currency: 'USD', minor: '1533' },
        { currency: 'TRY', minor: '64067' },
      ],
      ratesAt: at('09:05'),
    },
    payments: [],
    plan: null,
    voided: null,
    reductions: [],
    // As the server says it: without a reduction, its total.
    due: extra.totals?.total ?? syp('222625'),
    planName: null,
    replacesId: null,
    openBalanceElsewhere: [],
    patientCredit: null,
    version: 3,
    issuedAt: at('09:40'),
    issuedByName: DOCTOR,
    createdAt: at('09:30'),
    ...extra,
  };
}

export const draft = (extra: Partial<Invoice> = {}) =>
  invoice({
    id: DRAFT_ID,
    number: null,
    state: 'draft',
    issuedAt: null,
    issuedByName: null,
    totals: { ...invoice().totals },
    ...extra,
  });

export function preview(extra: Partial<PaymentPreview> = {}): PaymentPreview {
  return {
    currency: 'SYP',
    due: syp('222625'),
    lines: [],
    applied: syp('0'),
    remainder: syp('222625'),
    remainderIn: [],
    rounding: null,
    toCredit: null,
    allocations: [],
    drawerShort: [],
    ratesSeen: [SYP_RATE.id],
    patientCredit: { currency: 'USD', minor: '0' },
    ...extra,
  };
}

/** The receipt of the worked example: 10 USD and 800 SYP in, 30 SYP back. */
export function paid(): PaymentResult {
  const line = (direction: 'in' | 'out', currency: 'SYP' | 'USD', minor: string) => ({
    direction,
    currency,
    amount: { currency, minor },
    rateId: currency === 'SYP' ? SYP_RATE.id : null,
    override: null,
    rate: currency === 'SYP' ? '145.25' : '1',
    rateKind: direction === 'in' ? ('receive' as const) : ('give' as const),
    invoiceEquivalent: syp(currency === 'USD' ? '145250' : minor),
    baseEquivalent: { currency: 'USD' as const, minor: '0' },
    how: direction === 'out' ? ('nearest_unit' as const) : null,
    nonCash: false,
    reference: null,
    credit: false,
  });
  return {
    receipt: {
      id: ID(90),
      number: '2026-000012',
      provisionalNumber: null,
      kind: 'payment',
      invoiceIds: [INVOICE_ID],
      patientId: PATIENT_ID,
      branchId: SHAHBA,
      sessionId: ID(40),
      cashierName: null,
      at: at('10:40'),
      currency: 'SYP',
      lines: [line('in', 'USD', '1000'), line('in', 'SYP', '80000'), line('out', 'SYP', '3000')],
      rounding: syp('-375'),
      toCredit: null,
      allocations: [],
      offline: false,
      copy: false,
      reasonCode: null,
      refundsReceiptId: null,
    },
    invoices: [invoice({ state: 'paid', version: 4 })],
  };
}

/** The billing routes, with the member's drawer open and the invoice and its writes answered. */
export function invoiceApi(
  role: Parameters<typeof billingApi>[0] = 'receptionist',
  opts: { open?: boolean; inv?: Invoice } = {},
): FakeApi {
  const api = billingApi(role);
  const inv = opts.inv ?? invoice();
  const session = opts.open === false ? null : { id: ID(40), state: 'open' as const };
  api.answers['/api/billing/context'] = () => json(200, context(SHAHBA, { session }));
  api.answers['/api/billing/invoices'] = (body) =>
    body === undefined
      ? json(200, {
          items: [
            unpaid(1, { id: INVOICE_ID }),
            unpaid(2, { id: DRAFT_ID, number: null, state: 'draft' }),
          ],
        })
      : json(201, draft());
  api.answers[`/api/billing/invoices/${INVOICE_ID}`] = () => json(200, inv);
  api.answers[`/api/billing/invoices/${DRAFT_ID}`] = (body) =>
    json(200, body === undefined ? draft() : draft({ version: 4 }));
  api.answers[`/api/billing/invoices/${DRAFT_ID}/issue`] = () =>
    json(201, invoice({ id: DRAFT_ID, version: 4 }));
  api.answers['/api/billing/services'] = () => json(200, { items: [] });
  api.answers['/api/billing/services/frequent'] = () => json(200, { items: [] });
  api.answers['/api/billing/payments/preview'] = () => json(200, preview());
  api.answers['/api/billing/payments'] = () => json(201, paid());
  return api;
}

const rowOf = (root: HTMLElement, number: string | null) => {
  const row = [...root.querySelectorAll<HTMLTableRowElement>('tbody tr')].find((tr) =>
    number === null ? tr.textContent.includes('مسودة') : tr.textContent.includes(number),
  );
  if (!row) throw new Error(`no row ${String(number)}`);
  return row;
};

/** «الحسابات», then the row's button: the drawer (and for an issued invoice the dialog) opens. */
export async function openFromDueList(api: FakeApi, number: string | null): Promise<HTMLElement> {
  const root = await openPage(api, BILLING);
  const button = rowOf(root, number).querySelector('button');
  if (!button) throw new Error('no row button');
  await click(button);
  await flush(150);
  return root;
}

export const drawer = () => {
  const found = document.querySelector<HTMLElement>('[data-testid="invoice-drawer"]');
  if (!found) throw new Error('no invoice drawer');
  return found;
};

export const dialog = () => document.querySelector<HTMLElement>('[data-testid="pay-dialog"]');
