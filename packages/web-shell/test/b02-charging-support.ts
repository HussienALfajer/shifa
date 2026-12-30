// Fixtures of charging what was done (slice B-02-08; design/screens/dental-plans/today*): what the server
// asks, what it answers, and the visit's invoices. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import { AID, BRANCH } from './a04-support.ts';
import { invoice } from './a06-invoice-support.ts';
import { visit } from './a07-visit-support.ts';

export type Option = Schemas['ToothChargeOption'];
export type Charge = Schemas['AppliedToothCharge'];
type Money = Schemas['Money'];

export const usd = (minor: number): Money => ({ currency: 'USD', minor: String(minor) });
export const lira = (minor: number): Money => ({ currency: 'TRY', minor: String(minor) });

export const option = (extra: Partial<Option> = {}): Option => ({
  ...{ planItemId: null, planName: null, serviceId: AID(953), name: 'تاج زيركون' },
  ...{ teeth: [46], count: 1, planned: null, accepted: null, inAgreement: false },
  ...{ unitPrice: usd(12000), amount: usd(12000) },
  ...extra,
});
export const fits = [
  option(),
  option({
    ...{ serviceId: AID(954), name: 'تاج خزف على معدن' },
    ...{ unitPrice: usd(7000), amount: usd(7000) },
  }),
] as const;
/** A bridge of four units where the patient said yes to three. */
export const bridge = (extra: Partial<Option> = {}) =>
  option({
    ...{ planItemId: AID(961), planName: 'خطة العلاج', serviceId: AID(956), name: 'جسر زيركون' },
    ...{ teeth: [34, 35, 36, 37], count: 4, planned: 3, accepted: true, amount: usd(48000) },
    ...extra,
  });

export const DRAFT_INVOICE = AID(970);
export const LINE = AID(971);
export const EXAM_INVOICE = AID(972);
export const EXAM_LINE = AID(973);
export const charge = (how: Charge['how'], extra: Partial<Charge> = {}): Charge => ({
  ...{ how, planItemId: null, invoiceId: null, lineId: null, amount: null },
  ...extra,
});
export const ADDED = charge('added', {
  ...{ invoiceId: DRAFT_INVOICE, lineId: LINE, amount: usd(12000) },
});

export const invoiceApi = (id: string) => `/api/billing/invoices/${id}`;
export const service = (extra: Partial<Schemas['VisitService']> = {}): Schemas['VisitService'] => ({
  ...{ invoiceLineId: LINE, invoiceId: DRAFT_INVOICE, serviceId: AID(953), name: 'تاج زيركون' },
  ...{ quantity: 1, price: usd(12000), addedByName: null, removable: false },
  ...extra,
});
/** An invoice of the visit with one line. */
export function visitInvoice(
  { invoiceLineId, invoiceId, serviceId, name, quantity }: Schemas['VisitService'],
  amount: Money,
  extra: Partial<Schemas['Invoice']> = {},
): Schemas['Invoice'] {
  const nothing = { ...amount, minor: '0' };
  const [line] = invoice().lines;
  if (line === undefined) throw new Error('a line');
  return invoice({
    ...{ id: invoiceId, number: null, state: 'draft', issuedAt: null, issuedByName: null },
    ...{ branchId: BRANCH, patient: { ...invoice().patient, id: visit().patient.id } },
    currency: amount.currency,
    lines: [
      {
        ...{ ...line, id: invoiceLineId, serviceId, name, quantity },
        ...{ unitPrice: amount, total: amount, source: 'visit', treatment: 'chair' },
        teeth: [46],
      },
    ],
    totals: {
      ...{ subtotal: amount, discount: nothing, total: amount, paid: nothing, balance: amount },
      baseTotal: nothing,
    },
    due: amount,
    ...extra,
  });
}
