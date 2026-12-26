// Offline cash: the billing command payloads of `POST /offline/commands` (spec A-06 criteria 27,
// 28, 48, 49; slice A-06-08; the screen contract's offline billing command table). Each is applied
// at sync by its online twin's core, in upload order, in A-05-09's loop:
// * `issue_invoice`: a draft opened, its lines set at the unit prices the device stored and issued
//   at once with the clinic's next number (remap `invoiceNumber`); a service made inactive since is
//   applied at the stored price with notice `service_inactive`; a discount above the clinic's limit
//   without `billing.discount.above_limit` is rejected `discount_above_limit`.
// * `pay` and `deposit`: as `POST /billing/payments`, `invoiceRefs[]` naming invoices or earlier
//   `issue_invoice` commands (`depends_on_failed` when that command did not apply), at the rates
//   the device saw (`ratesSeen[]` with their values: the branch's rate rows in force at or after the
//   device's last snapshot, else `rate_unknown`), in the session it held (`sessionId`), worked out
//   against the amount it saw due (`dueSeen`) so the change it gave is the receipt's (remap
//   `receiptNumber`). No rate override and no transfer offline (both online only).
// * `refund`: as `POST /billing/refunds` from a receipt (`receiptRef`: an id or an earlier `pay` or
//   `deposit` command), an invoice (`invoiceRef`) or the patient's credit, with the lines the
//   device gave (cash) at the give rates it saw; the cap is read on the server (`refund_exceeds_paid`:
//   nothing saved).
// Online-only actions (open, count, close, expense, safe deposit, float adjustment, rate, override,
// void, settings, prices, rules) have no offline type (criterion 27). Keys only.
import { z } from 'zod';
import { DiscountInput, DiscountReasonCode } from './billing-invoices.ts';
import { RefundReasonCode, ResidueChoice } from './billing-receipts.ts';
import { REFUND_RULES, RefundLineInput, RefundTo } from './billing-refunds.ts';
import { BillingCurrency, Money } from './money-shapes.ts';

const Minor = z.string().regex(/^(0|[1-9]\d{0,14})$/);
const Positive = z.string().regex(/^[1-9]\d{0,14}$/);
const Provisional = z.int().min(1).max(999_999);

export const OFFLINE_BILLING_RULES = {
  linesMax: 30,
  invoiceRefsMax: 10,
  tendersMax: 6,
} as const;

/** A rate row the device worked with, and the values it stored for it. */
export const OfflineRateSeen = z
  .strictObject({ rateId: z.uuid(), receive: z.string().max(24), give: z.string().max(24) })
  .meta({ id: 'OfflineRateSeen' });
export type OfflineRateSeen = z.infer<typeof OfflineRateSeen>;

/** A line as the device priced it from its snapshot (`unitPrice` in the service's currency). */
export const OfflineInvoiceLine = z
  .strictObject({
    serviceId: z.uuid(),
    quantity: z.int().min(1).max(99),
    unitPrice: Minor,
    discount: DiscountInput.optional(),
  })
  .meta({ id: 'OfflineInvoiceLine' });
export type OfflineInvoiceLine = z.infer<typeof OfflineInvoiceLine>;

/** A note handed over offline: cash only, at the rate the device saw. */
export const OfflineTender = z
  .strictObject({ currency: BillingCurrency, amount: Positive })
  .meta({ id: 'OfflineTender' });
export type OfflineTender = z.infer<typeof OfflineTender>;

const ratesSeen = z.array(OfflineRateSeen).max(6);
const unique = (list: readonly unknown[]) => new Set(list).size === list.length;
const invoiceRefs = z
  .array(z.uuid())
  .max(OFFLINE_BILLING_RULES.invoiceRefsMax)
  .refine(unique, { params: { reason: 'duplicate_invoice' } });
const changeCurrencies = z
  .array(BillingCurrency)
  .max(3)
  .refine(unique, { params: { reason: 'change_currency' } });

export const OfflineIssueInvoicePayload = z
  .strictObject({
    branchId: z.uuid(),
    /** A chart's id, or the command id of a `register_patient` earlier in the outbox. */
    patientRef: z.uuid(),
    doctorMemberId: z.uuid(),
    appointmentId: z.uuid().nullable(),
    lines: z.array(OfflineInvoiceLine).min(1).max(OFFLINE_BILLING_RULES.linesMax),
    discount: DiscountInput.optional(),
    discountReasonCode: DiscountReasonCode.optional(),
    currency: BillingCurrency,
    provisionalNumber: Provisional,
    ratesSeen,
  })
  .meta({ id: 'OfflineIssueInvoicePayload' });

export const OfflinePayPayload = z
  .strictObject({
    invoiceRefs: invoiceRefs.min(1),
    sessionId: z.uuid(),
    tenders: z.array(OfflineTender).min(1).max(OFFLINE_BILLING_RULES.tendersMax),
    changeCurrencies,
    residue: ResidueChoice.optional(),
    /** What the device saw due, in the oldest invoice's currency. */
    dueSeen: Minor,
    /** The patient's credit to spend, base minor units. */
    useCredit: Positive.optional(),
    provisionalNumber: Provisional,
    ratesSeen,
  })
  .meta({ id: 'OfflinePayPayload' });

/** A deposit on one invoice (`invoiceRefs` of one) or to a patient's credit (`patientRef`). */
export const OfflineDepositPayload = z
  .strictObject({
    invoiceRefs: invoiceRefs.max(1),
    patientRef: z.uuid().optional(),
    sessionId: z.uuid(),
    tenders: z.array(OfflineTender).min(1).max(OFFLINE_BILLING_RULES.tendersMax),
    provisionalNumber: Provisional,
    ratesSeen,
  })
  .refine((p) => (p.invoiceRefs.length === 1) !== (p.patientRef !== undefined), {
    path: ['invoiceRefs'],
    params: { reason: 'deposit_target' },
  })
  .meta({ id: 'OfflineDepositPayload' });

export const OfflineRefundPayload = z
  .strictObject({
    /** A receipt's id, or the command id of a `pay` or `deposit` earlier in the outbox. */
    receiptRef: z.uuid().optional(),
    /** An invoice's id, or the command id of an `issue_invoice` earlier in the outbox. */
    invoiceRef: z.uuid().optional(),
    patientId: z.uuid().optional(),
    reasonCode: RefundReasonCode,
    note: z.string().trim().min(1).max(REFUND_RULES.noteMax).optional(),
    /** `to` of `POST /billing/refunds` (the move type holds `to`). */
    refundTo: RefundTo,
    /** The session a cash refund came out of. */
    sessionId: z.uuid().optional(),
    /** What the device gave back (cash), one line per currency. */
    refundLines: z.array(RefundLineInput).min(1).max(3).optional(),
    provisionalNumber: Provisional,
    ratesSeen,
  })
  .refine(
    (p) => [p.receiptRef, p.invoiceRef, p.patientId].filter((v) => v !== undefined).length === 1,
    { path: ['receiptRef'], params: { reason: 'refund_target' } },
  )
  .refine(
    (p) => p.refundTo === 'credit' || (p.sessionId !== undefined && p.refundLines !== undefined),
    {
      path: ['refundLines'],
      params: { reason: 'refund_target' },
    },
  )
  .meta({ id: 'OfflineRefundPayload' });

/** The billing types' fields of the one named `OfflineCommandPayload`, each optional. */
export const OFFLINE_BILLING_PAYLOAD_FIELDS = {
  lines: z.array(OfflineInvoiceLine).optional(),
  discount: DiscountInput.optional(),
  discountReasonCode: DiscountReasonCode.optional(),
  currency: BillingCurrency.optional(),
  provisionalNumber: Provisional.optional(),
  ratesSeen: ratesSeen.optional(),
  invoiceRefs: z.array(z.uuid()).optional(),
  sessionId: z.uuid().optional(),
  tenders: z.array(OfflineTender).optional(),
  changeCurrencies: z.array(BillingCurrency).optional(),
  residue: ResidueChoice.optional(),
  dueSeen: Minor.optional(),
  useCredit: Positive.optional(),
  receiptRef: z.uuid().optional(),
  invoiceRef: z.uuid().optional(),
  patientId: z.uuid().optional(),
  reasonCode: z.string().optional(),
  note: z.string().optional(),
  refundTo: RefundTo.optional(),
  refundLines: z.array(RefundLineInput).optional(),
};

/** A provisional number and the final one (`2026-000184`). */
export const OfflineRemapFinal = z
  .object({ from: z.int().min(1), to: z.string() })
  .meta({ id: 'OfflineRemapFinal' });

export const OFFLINE_BILLING_CONFLICTS = [
  'refund_exceeds_paid',
  'invoice_voided_online',
  'session_past_day',
  'session_closed',
] as const;
export const OFFLINE_BILLING_NOTICES = [
  'overpaid_to_credit',
  // The credit the device spent was no longer there: the cash is kept, the rest is owed.
  'credit_gone',
  'allocated_oldest',
  'rate_superseded',
  'service_inactive',
] as const;
export const OFFLINE_BILLING_REJECTIONS = [
  'discount_above_limit',
  'no_session',
  'rate_unknown',
] as const;

/**
 * What a billing notice carries: the credit an over-payment became (`overpaid_to_credit`), what the
 * invoices still owe (`credit_gone`).
 */
export const OFFLINE_NOTICE_FIELDS = { credit: Money.optional(), owed: Money.optional() };
