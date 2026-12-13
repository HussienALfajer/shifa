// Payment and receipt routes (spec A-06 criteria 8, 15–17, 21, 30, 39–41, 47; slice A-06-06).
// Shapes: billing-receipts.ts. Online here; the offline `pay` command is A-06-08's.
// * `POST /billing/payments/preview` (`billing.charge`, an own open session in the invoices'
//   branch): the server's lines, rounding or credit, allocation and `drawerShort[]` (codes only).
// * `POST /billing/payments` (`billing.charge`, an own open session on its branch day): one
//   receipt for one invoice or several of one patient and branch, oldest first; idempotent on
//   `commandId`. 409 `no_open_session`, `session_awaiting_approval`, `session_not_open`,
//   `session_past_day`, `invoice_not_payable` (with `invoiceId`, `state`), `rates_changed` (with
//   the fresh `rates`), `no_rate_today` (with `currency`), `overpaid_choose`, `command_id_taken`;
//   403 for an override without `billing.rates.override` in the branch; 400 `validation_failed`
//   (`override_out_of_bound` with `maxPct`, `transfer_currency`, `transfer_reference`,
//   `allocation_sum`, `allocation_line`, `invoice_patient`, `invoice_branch`, `duplicate_invoice`,
//   `change_currency`, `currency_off`, `override_non_cash`,
//   `transfer_over_due`, `credit_over_due`, `deposit_target`); `kind: refund` 400 (refunds have
//   their own route). A-06-07: `kind: deposit` on one invoice (a draft included) or a `patientId`
//   with no invoice; `useCredit` spends the patient's credit (409 `no_credit` above it).
// * `GET /billing/receipts/:id` and `GET /billing/receipts/:id/print?width=` (`billing.view` in
//   the receipt's branch; a doctor's own patients only): the receipt and its print data; a second
//   print is a copy («نسخة»).
// A receipt or invoice a member may not reach answers 404, as if it did not exist.
import { z } from 'zod';
import { CreditMinor, checkTarget } from './billing-credit.ts';
import { AmountMinor, Invoice } from './billing-invoices.ts';
import {
  OverrideReasonCode,
  PaymentPreview,
  RECEIPT_RULES,
  Receipt,
  ReceiptKind,
  ReceiptPrint,
  ReceiptWidth,
  ResidueChoice,
} from './billing-receipts.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency } from './money-shapes.ts';

const unique = (list: readonly unknown[]) => new Set(list).size === list.length;
/** A positive amount in minor units. */
const positive = AmountMinor.refine((s) => s !== '0');

export const RateOverrideInput = z
  .strictObject({ rate: z.string().max(24), reasonCode: OverrideReasonCode })
  .meta({ id: 'RateOverrideInput' });

/** A note handed over; a transfer is an SYP tender with `nonCash` and its `reference`. */
export const PaymentTender = z
  .strictObject({
    currency: BillingCurrency,
    amount: positive,
    override: RateOverrideInput.optional(),
    nonCash: z.boolean().optional(),
    reference: z.string().trim().min(1).max(RECEIPT_RULES.referenceMax).optional(),
  })
  .refine((t) => t.nonCash !== true || t.currency === 'SYP', {
    params: { reason: 'transfer_currency' },
    path: ['currency'],
  })
  .refine((t) => t.nonCash !== true || t.reference !== undefined, {
    params: { reason: 'transfer_reference' },
    path: ['reference'],
  })
  .refine((t) => t.nonCash === true || t.reference === undefined, {
    params: { reason: 'transfer_reference' },
    path: ['reference'],
  })
  .meta({ id: 'PaymentTender' });
export type PaymentTender = z.infer<typeof PaymentTender>;

const invoiceIds = z
  .array(z.uuid())
  .max(RECEIPT_RULES.invoicesMax)
  .refine(unique, { params: { reason: 'duplicate_invoice' } });

const changeCurrencies = z
  .array(BillingCurrency)
  .max(3)
  .refine(unique, { params: { reason: 'change_currency' } });

const depositFields = {
  /** A deposit with no invoice: the patient whose credit it becomes (A-06-07, gap 27). */
  patientId: z.uuid().optional(),
  /** The patient's credit to spend, in base minor units (A-06-07, criterion 18). */
  useCredit: CreditMinor.optional(),
};

export const PaymentPreviewRequest = z
  .strictObject({
    /** `payment` (default) or `deposit` (A-06-07). */
    kind: ReceiptKind.optional(),
    /** Oldest first is the server's order whatever order they come in; empty for a deposit to credit. */
    invoiceIds,
    tenders: z.array(PaymentTender).max(RECEIPT_RULES.tendersMax),
    /** In the cashier's order; empty: an over-payment needs `residue: credit`. */
    changeCurrencies,
    residue: ResidueChoice.optional(),
    ...depositFields,
  })
  .superRefine(checkTarget)
  .meta({ id: 'PaymentPreviewRequest' });
export type PaymentPreviewRequest = z.infer<typeof PaymentPreviewRequest>;

/** One line's share of the payment as the cashier chose it, in its invoice's currency. */
export const AllocationInput = z
  .strictObject({ invoiceId: z.uuid(), lineId: z.uuid(), amount: positive })
  .meta({ id: 'AllocationInput' });

export const PaymentRequest = z
  .strictObject({
    commandId: z.uuid(),
    deviceTime: z.iso.datetime(),
    kind: ReceiptKind,
    invoiceIds,
    /** Empty only when `useCredit` pays it all. */
    tenders: z.array(PaymentTender).max(RECEIPT_RULES.tendersMax),
    changeCurrencies,
    residue: ResidueChoice.optional(),
    /** The rate ids the dialog used (gap 19). */
    ratesSeen: z.array(z.uuid()).max(6),
    /** The cashier's allocation (criterion 30); absent: oldest first, by line. */
    allocation: z.array(AllocationInput).min(1).max(RECEIPT_RULES.allocationsMax).optional(),
    ...depositFields,
  })
  .superRefine(checkTarget)
  .meta({ id: 'PaymentRequest' });
export type PaymentRequest = z.infer<typeof PaymentRequest>;

/** The receipt and every invoice it paid, as they are now. */
export const PaymentResult = z
  .object({ receipt: Receipt, invoices: z.array(Invoice) })
  .meta({ id: 'PaymentResult' });
export type PaymentResult = z.infer<typeof PaymentResult>;

export const ReceiptIdParams = z.object({ id: z.uuid() }).meta({ id: 'ReceiptIdParams' });
export const ReceiptPrintQuery = z
  .object({ width: ReceiptWidth })
  .meta({ id: 'ReceiptPrintQuery' });

export const billingPaymentPreview = defineContract({
  operationId: 'billingPaymentPreview',
  method: 'POST',
  path: '/billing/payments/preview',
  summary: 'The server’s lines of a payment and the change the drawer cannot cover',
  // 409 `no_open_session`, `invoice_not_payable`, `no_rate_today`; 400 as the payment.
  request: { body: PaymentPreviewRequest },
  responses: { 200: PaymentPreview, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingPayment = defineContract({
  operationId: 'billingPayment',
  method: 'POST',
  path: '/billing/payments',
  summary: 'Take a payment in any mix of currencies on one receipt, oldest invoice first',
  request: { body: PaymentRequest },
  responses: { 201: PaymentResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingReceipt = defineContract({
  operationId: 'billingReceipt',
  method: 'GET',
  path: '/billing/receipts/:id',
  summary: 'A receipt with its lines and allocation',
  request: { params: ReceiptIdParams },
  responses: { 200: Receipt, 404: ErrorEnvelope },
});

export const billingReceiptPrint = defineContract({
  operationId: 'billingReceiptPrint',
  method: 'GET',
  path: '/billing/receipts/:id/print',
  summary: 'A receipt’s print data at 58 mm, 80 mm or A5; a second print is a copy',
  request: { params: ReceiptIdParams, query: ReceiptPrintQuery },
  responses: { 200: ReceiptPrint, 404: ErrorEnvelope },
});
