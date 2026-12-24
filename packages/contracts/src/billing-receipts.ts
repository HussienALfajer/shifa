// Receipts and mixed payments (spec A-06 criteria 8, 15–17, 21, 30, 39–41, 47; slice A-06-06;
// screen contract rows «الدفع», «دفع الكل، الأقدم أولًا» and the receipt print data): the shapes.
// A receipt belongs to the cashier's open cash session; it holds tender lines (`in`), change lines
// (`out`), at most one rounding amount or a credit for the patient, and the allocation of what it
// applied to the lines of the invoices it paid (oldest first unless the cashier chose). Several
// invoices are worked out in the oldest invoice's currency (`currency`, OD-201); each invoice's
// allocation is in its own currency. Money is `{ currency, minor }` (minor units as an integer
// string); rates are decimal strings (units per base unit). Routes: billing-receipt-routes.ts.
import { z } from 'zod';
import { Equivalents, InvoicePatient, PrintCopy, RatesFooterItem } from './billing-invoices.ts';
import { NextInstallment } from './billing-plans.ts';
import { OptInInvite } from './messaging-shapes.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { ReceiptBranding } from './page-images.ts';

export const RECEIPT_RULES = {
  invoicesMax: 20,
  tendersMax: 12,
  allocationsMax: 200,
  referenceMax: 60,
} as const;

/** A payment (A-06-06), a deposit or a refund (A-06-07). */
export const ReceiptKind = z.enum(['payment', 'deposit', 'refund']).meta({ id: 'ReceiptKind' });
export type ReceiptKind = z.infer<typeof ReceiptKind>;

/** Why money was given back (criterion 20, gap 26). */
export const RefundReasonCode = z
  .enum(['not_provided', 'wrong_charge', 'patient_request', 'other'])
  .meta({ id: 'RefundReasonCode' });
export type RefundReasonCode = z.infer<typeof RefundReasonCode>;

/** What may still be given back (gap 22). */
export const RefundCap = z
  .object({
    /** In the base currency: paid net of change, less earlier refunds. */
    base: Money,
    /** Per original tender currency, net of change and earlier refunds (each ≥ 0). */
    perCurrency: z.array(Money),
  })
  .meta({ id: 'RefundCap' });
export type RefundCap = z.infer<typeof RefundCap>;

/** `in` a note handed over; `out` change handed back (or a refund given). */
export const ReceiptLineDirection = z.enum(['in', 'out']).meta({ id: 'ReceiptLineDirection' });

/** Tenders at the receive rate, change at the give rate (criterion 16). */
export const RateKind = z.enum(['receive', 'give']).meta({ id: 'RateKind' });

/** Why a payment used its own rate (criterion 8, gap 26). */
export const OverrideReasonCode = z
  .enum(['market_moved', 'agreed', 'other'])
  .meta({ id: 'OverrideReasonCode' });
export type OverrideReasonCode = z.infer<typeof OverrideReasonCode>;

/** How a change line was reached: whole units of a first currency, the nearest unit of the last. */
export const ChangeHow = z.enum(['whole_units', 'nearest_unit']).meta({ id: 'ChangeHow' });

/** Where the residue goes: the rounding line (default) or the patient's credit (gap 16). */
export const ResidueChoice = z.enum(['rounding', 'credit']).meta({ id: 'ResidueChoice' });
export type ResidueChoice = z.infer<typeof ResidueChoice>;

/** A payment's own rate for one currency's tenders (criterion 8). */
export const RateOverride = z
  .object({ rate: z.string(), reasonCode: OverrideReasonCode })
  .meta({ id: 'RateOverride' });

export const ReceiptLine = z
  .object({
    direction: ReceiptLineDirection,
    currency: BillingCurrency,
    amount: Money,
    /** The rate row used; null for the base currency or an override. */
    rateId: z.uuid().nullable(),
    override: RateOverride.nullable(),
    /** The rate used, units per base unit ("1" for the base currency). */
    rate: z.string(),
    rateKind: RateKind,
    /** In the receipt's currency. */
    invoiceEquivalent: Money,
    baseEquivalent: Money,
    /** On change lines only. */
    how: ChangeHow.nullable(),
    /** «تحويل / محفظة»: an SYP tender outside the drawer's cash (criterion 21, gap 18). */
    nonCash: z.boolean(),
    reference: z.string().nullable(),
    /**
     * The patient's credit used as a tender (A-06-07): in the base currency, no cash moved
     * (`nonCash`), converted at today's receive rate (A-06-01 gap 17).
     */
    credit: z.boolean(),
  })
  .meta({ id: 'ReceiptLine' });
export type ReceiptLine = z.infer<typeof ReceiptLine>;

/** What a receipt applied to one invoice line, in that invoice's currency (criterion 30). */
export const ReceiptAllocation = z
  .object({ invoiceId: z.uuid(), lineId: z.uuid(), amount: Money })
  .meta({ id: 'ReceiptAllocation' });
export type ReceiptAllocation = z.infer<typeof ReceiptAllocation>;

export const Receipt = z
  .object({
    id: z.uuid(),
    /** `2026-000012` from the clinic's receipt sequence of the year. */
    number: z.string().nullable(),
    /** An offline receipt's number before sync (A-06-08); null online. */
    provisionalNumber: z.int().nullable(),
    kind: ReceiptKind,
    /** Oldest first. */
    invoiceIds: z.array(z.uuid()),
    patientId: z.uuid(),
    branchId: z.uuid(),
    /** The cashier's session; null for a refund to the patient's credit (no cash moved). */
    sessionId: z.uuid().nullable(),
    cashierName: z.string().nullable(),
    at: z.iso.datetime(),
    /** The currency the payment was worked out in: the oldest invoice's (OD-201). */
    currency: BillingCurrency,
    lines: z.array(ReceiptLine),
    /** Signed, in the receipt's currency: + the clinic kept it, − the clinic gave it. */
    rounding: Money.nullable(),
    /** The patient's credit from this receipt, in the base currency (gaps 16, 17). */
    toCredit: Money.nullable(),
    allocations: z.array(ReceiptAllocation),
    offline: z.boolean(),
    /** Printed before: the next print is a copy («نسخة»). */
    copy: z.boolean(),
    /** A refund's reason; null on payments and deposits. */
    reasonCode: RefundReasonCode.nullable(),
    /** The receipt a refund gave back from, when it named one. */
    refundsReceiptId: z.uuid().nullable(),
  })
  .meta({ id: 'Receipt' });
export type Receipt = z.infer<typeof Receipt>;

/** The server's figures for the payment dialog (criterion 17; contract row «الدفع» `short`). */
export const PaymentPreview = z
  .object({
    currency: BillingCurrency,
    /** What the invoices owe in the receipt's currency before the payment. */
    due: Money,
    lines: z.array(ReceiptLine),
    applied: Money,
    remainder: Money,
    /** The remainder in every enabled currency with a rate today (OD-202). */
    remainderIn: z.array(Money),
    rounding: Money.nullable(),
    toCredit: Money.nullable(),
    allocations: z.array(ReceiptAllocation),
    /** Change currencies the drawer cannot cover; codes only, never amounts; never blocks. */
    drawerShort: z.array(BillingCurrency),
    /** The rate ids used: send them back as `ratesSeen` (gap 19). */
    ratesSeen: z.array(z.uuid()),
    /** The patient's credit before this payment, in the base currency (A-06-07). */
    patientCredit: Money,
  })
  .meta({ id: 'PaymentPreview' });
export type PaymentPreview = z.infer<typeof PaymentPreview>;

/** «لا يكفي في الصندوق» is answered by the preview; the receipt widths of the print (criterion 47). */
export const ReceiptWidth = z.enum(['58', '80', 'a5']).meta({ id: 'ReceiptWidth' });
export type ReceiptWidth = z.infer<typeof ReceiptWidth>;

/** The print title: a payment receipt, a refund or a deposit (A-06-07). */
export const ReceiptTitle = z.enum(['receipt', 'refund', 'deposit']).meta({ id: 'ReceiptTitle' });

export const ReceiptPrintItem = z
  .object({
    name: z.string(),
    /** In its invoice's currency. */
    amount: Money,
    /** In the receipt's currency, with the rate, when its invoice is in another currency. */
    converted: z
      .object({ amount: Money, rate: z.string() })
      .meta({ id: 'ReceiptPrintConverted' })
      .nullable(),
  })
  .meta({ id: 'ReceiptPrintItem' });

export const ReceiptPrintLine = z
  .object({
    currency: BillingCurrency,
    amount: Money,
    rate: z.string(),
    rateKind: RateKind,
    invoiceEquivalent: Money,
    nonCash: z.boolean(),
    reference: z.string().nullable(),
  })
  .meta({ id: 'ReceiptPrintLine' });

export const ReceiptRemaining = z
  .object({ amount: Money, equivalents: Equivalents })
  .meta({ id: 'ReceiptRemaining' });

/** A receipt's print data at 58 mm, 80 mm or A5 (criteria 31, 47; gap 35). */
export const ReceiptPrint = z
  .object({
    width: ReceiptWidth,
    clinicName: z.string(),
    /** The printed name and logo of «هوية العيادة والطباعة» (A-08-04). */
    branding: ReceiptBranding,
    branchName: z.string(),
    timeZone: z.string(),
    title: ReceiptTitle,
    number: z.string().nullable(),
    provisionalNumber: z.int().nullable(),
    invoiceNumbers: z.array(z.string()),
    at: z.iso.datetime(),
    cashierName: z.string().nullable(),
    patient: InvoicePatient,
    /** A refund's reason; null otherwise. */
    reasonCode: RefundReasonCode.nullable(),
    items: z.array(ReceiptPrintItem),
    /** What the invoices owed before the payment, in the receipt's currency. */
    total: Money,
    tenders: z.array(ReceiptPrintLine),
    change: z.array(ReceiptPrintLine),
    rounding: Money.nullable(),
    /** What is left after a part payment, with today's equivalents; null when paid. */
    remaining: ReceiptRemaining.nullable(),
    /** The next installment of a planned invoice still owed after this receipt, or null. */
    nextInstallment: NextInstallment.nullable(),
    toCredit: Money.nullable(),
    /** The patient's credit balance after this receipt (base currency); null when none. */
    credit: Money.nullable(),
    ratesFooter: z.array(RatesFooterItem),
    /** An offline receipt's rates time (A-06-08); null online. */
    offline: z.object({ ratesAt: z.iso.datetime() }).meta({ id: 'ReceiptPrintOffline' }).nullable(),
    copy: PrintCopy.nullable(),
    sypDisplay: z.boolean(),
    /** As on a ticket (A-09-02): the patient's phone never wrote to the clinic's WhatsApp. */
    optIn: OptInInvite.nullable(),
  })
  .meta({ id: 'ReceiptPrint' });
export type ReceiptPrint = z.infer<typeof ReceiptPrint>;
