// «حسابات تحتاج مراجعة» on a server of its own (slice B-02-08; design/screens/dental-plans/review): four
// rows, one of each cause, that end as the API ends them. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import { EndReviewRequest } from '@shifa/contracts';
import { must } from './a03-support.ts';
import { DRAFT_ID, draft, invoice } from './a06-invoice-support.ts';
import { AZAZ, billingApi, ID, openPage, SHAHBA } from './a06-support.ts';
import { ZIRCONIA } from './b02-plans-support.ts';
import { flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

export type ReviewRow = Schemas['ReviewRow'];
type Money = Schemas['Money'];
export const REVIEWS = '/billing/reviews';
export const REVIEWS_API = '/api/billing/reviews';
export const CROWN_ID = ID(701);
export const VENEER_ID = ID(702);
const VISIT_ID = ID(703);
export const BILL_ID = ID(710);
const usd = (minor: string): Money => ({ currency: 'USD', minor });
export const lira = (minor: string): Money => ({ currency: 'TRY', minor });

const row = (n: number, extra: Partial<ReviewRow>, treatment = {}): ReviewRow => ({
  ...{ id: ID(720 + n), cause: 'not_charged', branchId: SHAHBA, day: '2027-01-12' },
  patient: {
    id: ID(730 + n),
    name: `مريضة تجريبية ${String(n)}`,
    fileNumber: 1041 + n,
    sex: 'female',
  },
  treatment: {
    ...{ serviceId: CROWN_ID, name: 'تاج زيركون', teeth: [46], count: 1 },
    ...{ planId: null, planName: null, doctorName: 'د. طبيبة تجريبية' },
    ...treatment,
  },
  ...{ invoice: null, amount: usd('10800'), allowed: ['charge', 'leave'], ...extra },
});
export const DONE = row(1, {}, { planId: ID(740), planName: 'خطة شاملة' });
export const PRICELESS = row(
  2,
  { cause: 'no_price', day: '2027-01-11', amount: null },
  { serviceId: null, name: null, teeth: [11] },
);
export const UNDONE = row(
  3,
  {
    ...{
      cause: 'not_done',
      day: '2027-01-13',
      amount: lira('90000'),
      allowed: ['reduce', 'leave'],
    },
    invoice: { id: BILL_ID, number: '2026-000398', state: 'paid' },
  },
  { serviceId: ID(704), name: 'حشوة ضوئية', teeth: [26] },
);
export const PULLED = row(
  4,
  {
    ...{
      cause: 'impossible',
      day: '2027-01-10',
      amount: usd('6000'),
      allowed: ['reduce', 'leave'],
    },
    invoice: { id: ID(711), number: '2026-000405', state: 'partly_paid' },
  },
  { serviceId: ID(705), name: 'معالجة لبّية', teeth: [46] },
);
export const ROWS = [DONE, PRICELESS, UNDONE, PULLED];

/** 1,250 liras, of which 900 come off; `paid` of it. */
export const billOf = (paid: string): Schemas['Invoice'] => {
  const whole = invoice({ id: BILL_ID, number: '2026-000398', state: 'paid', currency: 'TRY' });
  const zero = lira('0');
  const left = BigInt(125000) - BigInt(paid);
  return {
    ...whole,
    due: lira('125000'),
    totals: {
      ...{ subtotal: lira('125000'), discount: zero, total: lira('125000') },
      ...{ paid: lira(paid), balance: lira(String(left)), baseTotal: usd('3000') },
    },
  };
};

const listed = (id: string, name: string, price: Money) => ({
  ...{ id, name, code: null, currency: price.currency, price },
  ...{ priceSource: 'clinic' as const, appointmentTypeIds: [] },
});
export const treatment = (serviceId: string, name: string, price: Money) => ({
  ...ZIRCONIA,
  ...{ serviceId, name, price },
});

export interface ReviewsApi extends FakeApi {
  rows: readonly ReviewRow[];
  /** What each end sent. */
  ends: Schemas['EndReviewRequest'][];
}
export interface Setting {
  rows?: readonly ReviewRow[];
  role?: Parameters<typeof billingApi>[0];
  branchId?: string | null;
  pack?: boolean;
  /** Paid of the invoice that is reduced, in minor units. */
  paid?: string;
  keys?: readonly string[];
}
export function reviewsApi({
  rows = ROWS,
  role = 'receptionist',
  branchId = SHAHBA,
  pack = true,
  paid = '0',
  keys = [],
}: Setting = {}): ReviewsApi {
  const api = Object.assign(billingApi(role, branchId), {
    rows,
    ends: [],
  }) as unknown as ReviewsApi;
  if (api.session) {
    const permissions = [...api.session.permissions, ...keys] as typeof api.session.permissions;
    api.session = { ...api.session, permissions };
  }
  api.answers['/api/clinic/capabilities'] = () =>
    json(200, { entitlements: { 'pack.dental': pack }, limits: [] });
  api.answers[REVIEWS_API] = () => json(200, { rows: api.rows, count: api.rows.length });
  api.answers['/api/billing/services'] = () =>
    json(200, {
      items: [
        listed(VENEER_ID, 'وجه خزفي', usd('15000')),
        listed(VISIT_ID, 'معاينة', lira('50000')),
      ],
    });
  api.answers['/api/clinical/dental-services'] = () =>
    json(200, { items: [treatment(VENEER_ID, 'وجه خزفي', usd('15000'))] });
  api.answers[`/api/billing/invoices/${BILL_ID}`] = () => json(200, billOf(paid));
  api.answers[`/api/billing/invoices/${DRAFT_ID}`] = () => json(200, draft());
  for (const r of ROWS)
    api.answers[`${REVIEWS_API}/${r.id}/end`] = (body) => {
      const how = EndReviewRequest.parse(body);
      api.ends.push(how);
      api.rows = api.rows.filter((x) => x.id !== r.id);
      return json(200, doneAs(how, r, paid));
    };
  return api;
}

export function doneAs(how: EndReviewRequest, r: ReviewRow, paid: string): Schemas['ReviewDone'] {
  const ended = { how: how.how, at: '2027-01-14T08:00:00.000Z', byName: 'لين تجريبية' };
  const none = { ended, invoice: null, reduction: null, receipt: null };
  if (how.how === 'leave') return none;
  if (how.how === 'charge') return { ...none, invoice: draft() };
  const total = must(r.amount, 'an amount');
  const amount = lira(String(BigInt(paid) - 35000n));
  const id = ID(750);
  return {
    ...none,
    invoice: billOf(paid),
    reduction: {
      ...{ id: ID(751), invoiceId: BILL_ID, number: 1, at: ended.at, byName: ended.byName },
      ...{ reason: how.reason, total, lines: [] },
      excess: how.excessAs === null ? null : { as: how.excessAs, amount, receiptId: id },
    },
    receipt:
      how.excessAs === null
        ? null
        : {
            ...{ id, number: '2026-000777', kind: 'refund', at: ended.at, branchId: r.branchId },
            ...{
              copy: false,
              patientId: r.patient.id,
              cashierName: 'لين تجريبية',
              currency: 'TRY',
            },
            ...{ invoiceIds: [BILL_ID], allocations: [], offline: false, provisionalNumber: null },
            ...{ reasonCode: 'not_provided', refundsReceiptId: null, rounding: null },
            sessionId: how.excessAs === 'refund' ? ID(752) : null,
            toCredit: how.excessAs === 'refund' ? null : amount,
            lines: [
              {
                ...{ amount, currency: 'TRY', direction: 'out', how: null, nonCash: false },
                ...{ credit: how.excessAs === 'credit', override: null, rate: '1', rateId: null },
                ...{ rateKind: 'give', reference: null, invoiceEquivalent: amount },
                baseEquivalent: usd('1000'),
              },
            ],
          },
  };
}

export async function openReviews(api: ReviewsApi): Promise<void> {
  await openPage(api, REVIEWS);
  await flush(80);
}
export const rowsShown = () => [
  ...document.querySelectorAll<HTMLElement>('[data-testid="review-row"]'),
];
export const refuse = (api: ReviewsApi, r: ReviewRow, status: number, code: string, extra = {}) => {
  api.answers[`${REVIEWS_API}/${r.id}/end`] = () => errorAnswer(status, code, extra);
};
export { AZAZ, SHAHBA };
