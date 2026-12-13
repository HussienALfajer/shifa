// Refunds (spec A-06 criteria 20, 44, 13, 33; A-06-01 gaps 22–25; OD-205; slice A-06-07; screen
// contract rows «استرداد» `refundFull`, `refundLine`, `refundShort`, `refundDenied` and «إلغاء
// فاتورة مدفوعة» `voidPaid`). A refund is a receipt of `kind: refund` with `out` lines at today's
// give rates, rounded down to cash units. It gives back from one invoice (`invoiceId`), one receipt
// (`receiptId`, a receipt of one invoice or a deposit to credit) or the patient's credit alone
// (`patientId`, cash only). Its cap is what the patient paid net of change, less earlier refunds,
// in the base currency and per original currency (gap 22); lines default to the original tender
// currencies. To cash it needs the member's open session (`drawerShort[]` names a currency the
// drawer cannot cover, with SYP offered; gap 24); to credit it needs none (gap 23). The invoice's
// paid amount falls by the refund and the amount is owed again (OD-205); voiding it then goes
// through (gap 25). `billing.refund` in the invoice's branch; audited with ids and codes only.
import { z } from 'zod';
import { Invoice } from './billing-invoices.ts';
import { Receipt, ReceiptLine, RefundCap, RefundReasonCode } from './billing-receipts.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency, Money } from './money-shapes.ts';

export const REFUND_RULES = {
  noteMax: 200,
} as const;

/** Cash from the drawer now, or the patient's credit (gap 23). */
export const RefundTo = z.enum(['cash', 'credit']).meta({ id: 'RefundTo' });
export type RefundTo = z.infer<typeof RefundTo>;

export const RefundLineInput = z
  .strictObject({
    currency: BillingCurrency,
    amount: z.string().regex(/^[1-9]\d{0,14}$/),
  })
  .meta({ id: 'RefundLineInput' });

/** One line per currency (400 `refund_currency`). */
const refundLines = z
  .array(RefundLineInput)
  .min(1)
  .max(3)
  .refine((lines) => new Set(lines.map((l) => l.currency)).size === lines.length, {
    params: { reason: 'refund_currency' },
  })
  .optional();

const target = {
  /** Give back from this receipt (one invoice, or a deposit to credit). */
  receiptId: z.uuid().optional(),
  /** Give back from what this invoice was paid. */
  invoiceId: z.uuid().optional(),
  /** Give the patient's credit back in cash (no invoice). */
  patientId: z.uuid().optional(),
};

/** Exactly one of `receiptId`, `invoiceId`, `patientId` (400 `refund_target`). */
function oneTarget(
  body: {
    receiptId?: string | undefined;
    invoiceId?: string | undefined;
    patientId?: string | undefined;
  },
  ctx: z.RefinementCtx,
): void {
  const n = [body.receiptId, body.invoiceId, body.patientId].filter((v) => v !== undefined).length;
  if (n !== 1) {
    ctx.addIssue({ code: 'custom', path: ['invoiceId'], params: { reason: 'refund_target' } });
  }
}

export const RefundPreviewRequest = z
  .strictObject({
    ...target,
    to: RefundTo,
    /** Absent: the cap in the original currencies at give rates. */
    lines: refundLines,
  })
  .superRefine(oneTarget)
  .meta({ id: 'RefundPreviewRequest' });
export type RefundPreviewRequest = z.infer<typeof RefundPreviewRequest>;

export const RefundRequest = z
  .strictObject({
    commandId: z.uuid(),
    deviceTime: z.iso.datetime(),
    ...target,
    reasonCode: RefundReasonCode,
    /** Stays on the receipt; never in audit data. */
    note: z.string().trim().min(1).max(REFUND_RULES.noteMax).optional(),
    to: RefundTo,
    /** Absent: the cap in the original currencies at give rates. */
    lines: refundLines,
  })
  .superRefine(oneTarget)
  .meta({ id: 'RefundRequest' });
export type RefundRequest = z.infer<typeof RefundRequest>;

export const RefundPreview = z
  .object({
    cap: RefundCap,
    to: RefundTo,
    /** The out lines at today's give rates (empty for a refund to credit). */
    lines: z.array(ReceiptLine),
    /** What the refund comes to in the base currency. */
    total: Money,
    /** To credit: what the patient's credit gains, in the base currency; null to cash. */
    toCredit: Money.nullable(),
    /** Currencies the drawer cannot cover; codes only (gap 24). */
    drawerShort: z.array(BillingCurrency),
    /** With `drawerShort[]`: the whole refund in SYP at the give rate, or null. */
    sypOffer: Money.nullable(),
  })
  .meta({ id: 'RefundPreview' });
export type RefundPreview = z.infer<typeof RefundPreview>;

/** The refund's receipt and the invoice as it is now (null for a credit refund). */
export const RefundResult = z
  .object({ receipt: Receipt, invoice: Invoice.nullable() })
  .meta({ id: 'RefundResult' });
export type RefundResult = z.infer<typeof RefundResult>;

export const billingRefundPreview = defineContract({
  operationId: 'billingRefundPreview',
  method: 'POST',
  path: '/billing/refunds/preview',
  summary: 'The cap of a refund, its lines at give rates and the currencies the drawer lacks',
  request: { body: RefundPreviewRequest },
  responses: { 200: RefundPreview, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingRefund = defineContract({
  operationId: 'billingRefund',
  method: 'POST',
  path: '/billing/refunds',
  summary: 'Give money back to cash or credit within what the patient paid',
  // 409 `refund_exceeds_paid` with `cap`, `no_open_session`, `session_past_day`,
  // `command_id_taken`; 403 without `billing.refund`; 400 `refund_currency`, `refund_target`.
  request: { body: RefundRequest },
  responses: { 201: RefundResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
