// Invoice routes (spec A-06 criteria 11–14, 35–38, 33; slice A-06-04b; screen contract «الفاتورة»,
// the void rows, «بانتظار الدفع اليوم», the invoice print). Shapes: billing-invoices.ts.
// * `POST /billing/invoices` (`billing.charge` in the branch): a draft for a chart, a doctor and
//   optionally today's appointment, whose type's service comes first; an open draft for the same
//   appointment is answered instead of a second. `commandId` is the idempotency key.
// * `GET /billing/invoices/:id` (`billing.view` in its branch; a doctor reads own patients only).
// * `PUT /billing/invoices/:id` (draft only): the lines and the discounts, with `expectVersion`.
// * `POST /billing/invoices/:id/currency` (draft, no payment or deposit): every line reconverted.
// * `POST /billing/invoices/:id/issue`: the yearly number, never reused.
// * `POST /billing/invoices/:id/void` (`billing.void`): with a reason code; a new draft with the
//   same lines when asked (improvement 12). Online only.
// * `PUT /billing/invoices/:id/lines/:lineId/lab-cost`: after issue (gap 61).
// * `GET /billing/invoices?branchId=&state=unpaid_today` (`billing.view`).
// * `GET /billing/invoices/:id/print?copy=&plan=` (`billing.view`): the A5 print data; `plan=true`
//   adds the installment schedule (A-06-07, improvement 13).
// * `PUT /billing/invoices/:id/plan` (`billing.charge`; A-06-07): the installment plan of an issued
//   or partly paid invoice (409 `not_issued`, `paid_installment_locked`, `stale`; 400
//   `plan_sum_mismatch` with `difference`, `past_due_date`); audited.
// * `PUT /billing/invoices/:id/plan/reminders` (`billing.charge`; A-09-03): «لا تذكّر»; audited.
// * `GET /billing/services/frequent?doctorMemberId=&branchId=` (`billing.charge`): the doctor's
//   most used services of the last 30 days (improvement 6; OD-194).
import { z } from 'zod';
import {
  AmountMinor,
  DiscountInput,
  DiscountReasonCode,
  INVOICE_RULES,
  Invoice,
  InvoiceLineSource,
  InvoicePrint,
  InvoiceVoidResult,
  UnpaidInvoiceList,
  VoidReasonCode,
} from './billing-invoices.ts';
import { PlanRemindersRequest, PlanRequest } from './billing-plans.ts';
import { BranchServiceList } from './billing-services.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency } from './money-shapes.ts';

const commandId = z.uuid();
const deviceTime = z.iso.datetime();

export const OpenInvoiceRequest = z
  .strictObject({
    commandId,
    deviceTime,
    patientId: z.uuid(),
    branchId: z.uuid(),
    doctorMemberId: z.uuid(),
    /** Today's appointment or queue entry the invoice is for (its type's service comes first). */
    appointmentId: z.uuid().optional(),
  })
  .meta({ id: 'OpenInvoiceRequest' });
export type OpenInvoiceRequest = z.infer<typeof OpenInvoiceRequest>;

/**
 * A line as the drawer sends it. `id` names a line already on the draft: with the same service it
 * keeps the price it was added at (criterion 51); without `id` the line is priced now.
 */
export const InvoiceLineInput = z
  .strictObject({
    id: z.uuid().optional(),
    serviceId: z.uuid(),
    quantity: z.int().min(1).max(INVOICE_RULES.quantityMax),
    discount: DiscountInput.nullable().optional(),
    /** Minor units in the invoice's currency; null removes it. */
    labCost: AmountMinor.nullable().optional(),
    source: InvoiceLineSource.optional(),
  })
  .meta({ id: 'InvoiceLineInput' });
export type InvoiceLineInput = z.infer<typeof InvoiceLineInput>;

/** The whole draft: `lines` replace the lines; `discount` the invoice-level discount. */
export const UpdateInvoiceRequest = z
  .strictObject({
    expectVersion: z.int().min(0),
    lines: z.array(InvoiceLineInput).max(INVOICE_RULES.linesMax),
    discount: DiscountInput.nullable().optional(),
    /** Needed with a discount above the clinic's limit (with `billing.discount.above_limit`). */
    discountReasonCode: DiscountReasonCode.nullable().optional(),
  })
  .meta({ id: 'UpdateInvoiceRequest' });
export type UpdateInvoiceRequest = z.infer<typeof UpdateInvoiceRequest>;

export const InvoiceCurrencyRequest = z
  .strictObject({ expectVersion: z.int().min(0), currency: BillingCurrency })
  .meta({ id: 'InvoiceCurrencyRequest' });

export const IssueInvoiceRequest = z
  .strictObject({ commandId, deviceTime, expectVersion: z.int().min(0) })
  .meta({ id: 'IssueInvoiceRequest' });

export const VoidInvoiceRequest = z
  .strictObject({
    expectVersion: z.int().min(0),
    reasonCode: VoidReasonCode,
    note: z.string().trim().min(1).max(INVOICE_RULES.voidNoteMax).optional(),
    /** Open a new draft with the same lines (improvement 12). */
    reopenWithLines: z.boolean().optional(),
  })
  .meta({ id: 'VoidInvoiceRequest' });

export const LabCostRequest = z
  .strictObject({ expectVersion: z.int().min(0), amount: AmountMinor.nullable() })
  .meta({ id: 'LabCostRequest' });

export const InvoiceIdParams = z.object({ id: z.uuid() }).meta({ id: 'InvoiceIdParams' });
export const InvoiceLineParams = z
  .object({ id: z.uuid(), lineId: z.uuid() })
  .meta({ id: 'InvoiceLineParams' });

export const InvoiceListState = z.enum(['unpaid_today']).meta({ id: 'InvoiceListState' });
export const InvoiceListQuery = z
  .object({ branchId: z.uuid(), state: InvoiceListState })
  .meta({ id: 'InvoiceListQuery' });

export const InvoicePrintQuery = z
  .object({ copy: z.stringbool().optional(), plan: z.stringbool().optional() })
  .meta({ id: 'InvoicePrintQuery' });

export const FrequentServicesQuery = z
  .object({ doctorMemberId: z.uuid(), branchId: z.uuid() })
  .meta({ id: 'FrequentServicesQuery' });

export const billingInvoiceOpen = defineContract({
  operationId: 'billingInvoiceOpen',
  method: 'POST',
  path: '/billing/invoices',
  summary: 'Open a draft invoice for a chart (and today’s appointment)',
  // 403 `branch_not_held`; 404 (a chart, doctor, appointment or branch not found or not own);
  // 409 `command_id_taken`.
  request: { body: OpenInvoiceRequest },
  responses: { 201: Invoice, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingInvoice = defineContract({
  operationId: 'billingInvoice',
  method: 'GET',
  path: '/billing/invoices/:id',
  summary: 'One invoice with its lines, totals and equivalents',
  request: { params: InvoiceIdParams },
  responses: { 200: Invoice, 404: ErrorEnvelope },
});

export const billingInvoiceUpdate = defineContract({
  operationId: 'billingInvoiceUpdate',
  method: 'PUT',
  path: '/billing/invoices/:id',
  summary: 'Change a draft’s lines and discounts',
  // 400 `validation_failed` (`reason_required`, `percent`); 403 `discount_above_limit` (with
  // `limitPct`), `own_line`; 409 `stale` (with `invoice`), `not_draft`, `no_rate_today`.
  request: { params: InvoiceIdParams, body: UpdateInvoiceRequest },
  responses: { 200: Invoice, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingInvoiceCurrency = defineContract({
  operationId: 'billingInvoiceCurrency',
  method: 'POST',
  path: '/billing/invoices/:id/currency',
  summary: 'Change a draft’s currency; every line is reconverted',
  // 400 `currency_off`; 409 `currency_locked` (with `lockReason`), `not_draft`, `stale`,
  // `no_rate_today`.
  request: { params: InvoiceIdParams, body: InvoiceCurrencyRequest },
  responses: { 200: Invoice, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingInvoiceIssue = defineContract({
  operationId: 'billingInvoiceIssue',
  method: 'POST',
  path: '/billing/invoices/:id/issue',
  summary: 'Issue a draft with the clinic’s next number of the year',
  // 403 `discount_above_limit`; 409 `empty_invoice`, `stale`, `not_draft`, `command_id_taken`.
  request: { params: InvoiceIdParams, body: IssueInvoiceRequest },
  responses: { 200: Invoice, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingInvoiceVoid = defineContract({
  operationId: 'billingInvoiceVoid',
  method: 'POST',
  path: '/billing/invoices/:id/void',
  summary: 'Void an invoice with a reason, optionally reopening its lines as a new draft',
  // 409 `has_payments` (with `paid`), `voided`, `stale`.
  request: { params: InvoiceIdParams, body: VoidInvoiceRequest },
  responses: { 200: InvoiceVoidResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingInvoiceLabCost = defineContract({
  operationId: 'billingInvoiceLabCost',
  method: 'PUT',
  path: '/billing/invoices/:id/lines/:lineId/lab-cost',
  summary: 'Set or clear the lab cost of a line of an issued invoice',
  // 403 `own_line`; 409 `voided`, `stale`.
  request: { params: InvoiceLineParams, body: LabCostRequest },
  responses: { 200: Invoice, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingInvoiceList = defineContract({
  operationId: 'billingInvoiceList',
  method: 'GET',
  path: '/billing/invoices',
  summary: 'Today’s drafts and unpaid invoices of a branch',
  request: { query: InvoiceListQuery },
  responses: { 200: UnpaidInvoiceList, 404: ErrorEnvelope },
});

export const billingInvoicePrint = defineContract({
  operationId: 'billingInvoicePrint',
  method: 'GET',
  path: '/billing/invoices/:id/print',
  summary: 'The invoice’s A5 print data',
  request: { params: InvoiceIdParams, query: InvoicePrintQuery },
  responses: { 200: InvoicePrint, 404: ErrorEnvelope },
});

export const billingFrequentServices = defineContract({
  operationId: 'billingFrequentServices',
  method: 'GET',
  path: '/billing/services/frequent',
  summary: 'The doctor’s most used services of the last 30 days in a branch',
  request: { query: FrequentServicesQuery },
  responses: { 200: BranchServiceList, 404: ErrorEnvelope },
});

export const billingInvoicePlan = defineContract({
  operationId: 'billingInvoicePlan',
  method: 'PUT',
  path: '/billing/invoices/:id/plan',
  summary: 'Write the invoice’s installment plan (paid installments kept)',
  request: { params: InvoiceIdParams, body: PlanRequest },
  responses: { 200: Invoice, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingInvoicePlanReminders = defineContract({
  operationId: 'billingInvoicePlanReminders',
  method: 'PUT',
  path: '/billing/invoices/:id/plan/reminders',
  summary: 'Remind the patient of the plan’s installments, or not',
  // 404 also for an invoice without a plan; 409 `stale`.
  request: { params: InvoiceIdParams, body: PlanRemindersRequest },
  responses: { 200: Invoice, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
