// Invoices (spec A-06 criteria 11–14, 35–38, 33; slice A-06-04b; screen contract rows «الفاتورة»,
// the void rows of «التقسيط والاسترداد والإلغاء», «بانتظار الدفع اليوم», the invoice A5 print data and
// `QueueEntry.invoice`): the shapes. An invoice belongs to one chart, branch and doctor, optionally
// to an appointment; its currency is its first line's; lines priced in another currency carry the
// receive rate they were converted at; the number comes from one clinic sequence per year at
// issue. Money is `{ currency, minor }` with minor units as an integer string; rates and
// percentages are decimal strings. Routes and requests: billing-invoice-routes.ts.
import { z } from 'zod';
import { Plan } from './billing-plans.ts';
import { ToothNumber } from './clinical-teeth-shapes.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { ReceiptBranding } from './page-images.ts';

export const INVOICE_RULES = {
  linesMax: 50,
  quantityMax: 99,
  voidNoteMax: 200,
  /** The doctor's most used services offered as chips (improvement 6). */
  frequentMax: 4,
  frequentDays: 30,
} as const;

/** «مسودة», «صادرة», «مدفوعة جزئيًا», «مدفوعة», «ملغاة» (criterion 13). */
export const InvoiceState = z
  .enum(['draft', 'issued', 'partly_paid', 'paid', 'voided'])
  .meta({ id: 'InvoiceState' });
export type InvoiceState = z.infer<typeof InvoiceState>;

/**
 * Where a line came from: the appointment type's service, the price list, a frequent chip, or the
 * doctor in the visit («أضافه الطبيب», A-07-06; a drawer that sends it for a new line adds a
 * `price_list` one).
 */
export const InvoiceLineSource = z
  .enum(['appointment_type', 'price_list', 'frequent', 'visit'])
  .meta({ id: 'InvoiceLineSource' });
export type InvoiceLineSource = z.infer<typeof InvoiceLineSource>;

/** Where a line's price came from: the branch's own, or the clinic's (gap 9). */
export const LinePriceSource = z.enum(['branch', 'clinic']).meta({ id: 'LinePriceSource' });

/** A discount: an amount (minor units, in the line's or the invoice's currency) or a percentage. */
export const DiscountKind = z.enum(['amount', 'percent']).meta({ id: 'DiscountKind' });
export type DiscountKind = z.infer<typeof DiscountKind>;

/** Why a discount above the clinic's limit was given (gap 10). */
export const DiscountReasonCode = z
  .enum(['humanitarian', 'relative_or_staff', 'price_correction', 'other'])
  .meta({ id: 'DiscountReasonCode' });
export type DiscountReasonCode = z.infer<typeof DiscountReasonCode>;

/** Why an invoice was voided (gap 26). */
export const VoidReasonCode = z
  .enum(['wrong_service', 'wrong_patient', 'wrong_doctor', 'duplicate', 'other'])
  .meta({ id: 'VoidReasonCode' });
export type VoidReasonCode = z.infer<typeof VoidReasonCode>;

/** Why the currency can no longer change: a payment or a deposit on it (gap 12). */
export const CurrencyLockReason = z.enum(['payment', 'deposit']).meta({ id: 'CurrencyLockReason' });
export type CurrencyLockReason = z.infer<typeof CurrencyLockReason>;

/** An amount in minor units (a discount, a lab cost): zero or more, at most 15 digits. */
export const AmountMinor = z
  .string()
  .regex(/^(0|[1-9]\d{0,14})$/)
  .meta({ id: 'AmountMinor' });

/** A discount as asked: `value` minor units (`amount`) or a percentage (`percent`). */
export const DiscountInput = z
  .strictObject({ kind: DiscountKind, value: z.string().max(18) })
  .meta({ id: 'DiscountInput' });
export type DiscountInput = z.infer<typeof DiscountInput>;

/** A discount as stored: as asked, and what it takes off (`amount`). */
export const InvoiceDiscount = z
  .object({ kind: DiscountKind, value: z.string(), amount: Money })
  .meta({ id: 'InvoiceDiscount' });
export type InvoiceDiscount = z.infer<typeof InvoiceDiscount>;

/** A line priced in another currency, converted at the receive rate in force (criterion 11). */
export const InvoiceLineConverted = z
  .object({ amount: Money, rateId: z.uuid(), rate: z.string() })
  .meta({ id: 'InvoiceLineConverted' });

export const InvoiceLine = z
  .object({
    id: z.uuid(),
    serviceId: z.uuid(),
    /** The service's name when the line was priced, as the clinic typed it. */
    name: z.string(),
    source: InvoiceLineSource,
    priceSource: LinePriceSource,
    /** The pricing currency's price, kept from when the line was added (criterion 51). */
    unitPrice: Money,
    quantity: z.int().min(1),
    discount: InvoiceDiscount.nullable(),
    /** Null when the line is priced in the invoice's currency. */
    converted: InvoiceLineConverted.nullable(),
    /** After the line's discount, in the invoice's currency. */
    total: Money,
    /** In the invoice's currency (gap 61); never set by the line's own doctor. */
    labCost: Money.nullable(),
    doctorMemberId: z.uuid(),
    /** The doctor who added it in the visit (A-07-06); null otherwise. */
    addedByMemberId: z.uuid().nullable(),
    /**
     * Done on the teeth or in an agreement (B-02-07): its service, count, price and currency are not
     * the drawer's to change, nor its discount when it is a plan's (409 `line_of_plan`).
     */
    treatment: z.enum(['plan', 'chair']).meta({ id: 'LineTreatment' }).nullable(),
    /** Those a treatment's line is of, as FDI numbers (B-02-08); empty for another line. */
    teeth: z.array(ToothNumber),
  })
  .meta({ id: 'InvoiceLine' });
export type InvoiceLine = z.infer<typeof InvoiceLine>;

/** Today's equivalents of an amount in the branch's other enabled currencies (criterion 14). */
export const Equivalents = z
  .object({
    /** Currencies with no rate in force are left out. */
    items: z.array(Money),
    /** The newest rate used; null when none was. */
    ratesAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'Equivalents' });
export type Equivalents = z.infer<typeof Equivalents>;

/** What a reduction does with more paid than is left to owe: back to the patient, or their credit. */
export const ExcessAs = z.enum(['refund', 'credit']).meta({ id: 'ExcessAs' });
export type ExcessAs = z.infer<typeof ExcessAs>;
export const InvoiceReductionLine = z
  .object({ lineId: z.uuid(), units: z.int().min(1), amount: Money })
  .meta({ id: 'InvoiceReductionLine' });
/**
 * «تخفيض الفاتورة» (spec B-02b criterion 17; B-02-07): treatments of a plan that were not done, taken
 * off an issued invoice, which keeps its number, date and payments. Never changed after.
 */
export const InvoiceReduction = z
  .object({
    id: z.uuid(),
    invoiceId: z.uuid(),
    /** 1, 2, … of its invoice. */
    number: z.int().min(1),
    at: z.iso.datetime(),
    byName: z.string().nullable(),
    reason: z.string(),
    lines: z.array(InvoiceReductionLine),
    total: Money,
    /** What had been paid above what was left to owe; null: nothing. */
    excess: z
      .object({ as: ExcessAs, amount: Money, receiptId: z.uuid() })
      .meta({ id: 'InvoiceReductionExcess' })
      .nullable(),
  })
  .meta({ id: 'InvoiceReduction' });
export type InvoiceReduction = z.infer<typeof InvoiceReduction>;

export const InvoiceTotals = z
  .object({
    /** The lines before any discount. */
    subtotal: Money,
    /** Line discounts and the invoice's discount. */
    discount: Money,
    total: Money,
    paid: Money,
    /** What is owed: the total less its reductions, less what was paid. */
    balance: Money,
    /** The total in the base currency at the receive rate; null without a rate. */
    baseTotal: Money.nullable(),
  })
  .meta({ id: 'InvoiceTotals' });

export const InvoicePatient = z
  .object({ id: z.uuid(), displayName: z.string(), fileNumber: z.int() })
  .meta({ id: 'InvoicePatient' });

export const InvoiceDoctor = z
  .object({ memberId: z.uuid(), name: z.string().nullable() })
  .meta({ id: 'InvoiceDoctor' });

/**
 * A receipt on the invoice: a payment, a deposit (what it applied to the invoice once issued; the
 * whole amount held while a draft), a refund (its amount is what it took back), or the part of a
 * receipt paid from the patient's credit (`credit_applied`, its cash part a `payment`; OD-217).
 */
export const InvoicePaymentKind = z
  .enum(['payment', 'deposit', 'refund', 'credit_applied'])
  .meta({ id: 'InvoicePaymentKind' });

export const InvoicePayment = z
  .object({
    receiptId: z.uuid(),
    number: z.string().nullable(),
    at: z.iso.datetime(),
    amount: Money,
    kind: InvoicePaymentKind,
  })
  .meta({ id: 'InvoicePayment' });

export const InvoiceVoided = z
  .object({
    at: z.iso.datetime(),
    byName: z.string().nullable(),
    reasonCode: VoidReasonCode,
    note: z.string().nullable(),
    /** The draft opened in its place, if one was (improvement 12). */
    replacedById: z.uuid().nullable(),
  })
  .meta({ id: 'InvoiceVoided' });

/**
 * Another open invoice of the patient (gap 11), in any branch, oldest first: each names its branch
 * (OD-218), since a payment takes only the invoices of its own branch.
 */
export const OpenInvoiceRef = z
  .object({
    id: z.uuid(),
    number: z.string().nullable(),
    balance: Money,
    branchId: z.uuid(),
    branchName: z.string(),
  })
  .meta({ id: 'OpenInvoiceRef' });

export const Invoice = z
  .object({
    id: z.uuid(),
    /** `2026-000184` from issue on; null on a draft. */
    number: z.string().nullable(),
    /** An offline invoice's number before sync (A-06-08); null online. */
    provisionalNumber: z.int().nullable(),
    state: InvoiceState,
    patient: InvoicePatient,
    branchId: z.uuid(),
    doctor: InvoiceDoctor,
    appointmentId: z.uuid().nullable(),
    currency: BillingCurrency,
    currencyLocked: z.boolean(),
    lockReason: CurrencyLockReason.nullable(),
    lines: z.array(InvoiceLine),
    /** The invoice-level discount, in its currency. */
    discount: InvoiceDiscount.nullable(),
    /** Given with a discount above the clinic's limit (gap 10). */
    discountReasonCode: DiscountReasonCode.nullable(),
    totals: InvoiceTotals,
    /** Of the balance. */
    equivalents: Equivalents,
    payments: z.array(InvoicePayment),
    /** The installment plan (A-06-07), or null. */
    plan: Plan.nullable(),
    voided: InvoiceVoided.nullable(),
    /** Oldest first. */
    reductions: z.array(InvoiceReduction),
    /** The total less the reductions. */
    due: Money,
    /** The dental plan its treatments are of; null: none, or of several. */
    planName: z.string().nullable(),
    /** The invoice this draft replaces, when opened by a void. */
    replacesId: z.uuid().nullable(),
    openBalanceElsewhere: z.array(OpenInvoiceRef),
    /** The patient's credit in the base currency (A-06-07); null when none. */
    patientCredit: Money.nullable(),
    version: z.int().min(0),
    issuedAt: z.iso.datetime().nullable(),
    issuedByName: z.string().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Invoice' });
export type Invoice = z.infer<typeof Invoice>;

/** A void's answer: the voided invoice and the draft opened in its place, or null. */
export const InvoiceVoidResult = z
  .object({ invoice: Invoice, replacement: Invoice.nullable() })
  .meta({ id: 'InvoiceVoidResult' });
export type InvoiceVoidResult = z.infer<typeof InvoiceVoidResult>;

/** A row of «بانتظار الدفع اليوم»: today's drafts and unpaid invoices of the branch. */
export const UnpaidInvoiceItem = z
  .object({
    id: z.uuid(),
    number: z.string().nullable(),
    state: InvoiceState,
    patient: InvoicePatient,
    doctor: InvoiceDoctor,
    balance: Money,
    equivalents: Equivalents,
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'UnpaidInvoiceItem' });

export const UnpaidInvoiceList = z
  .object({ items: z.array(UnpaidInvoiceItem) })
  .meta({ id: 'UnpaidInvoiceList' });
export type UnpaidInvoiceList = z.infer<typeof UnpaidInvoiceList>;

/** A queue card's invoice (A-05's `QueueEntry.invoice`): «فاتورة مسودة», «مدفوعة» … */
export const QueueEntryInvoice = z
  .object({ id: z.uuid(), state: InvoiceState, number: z.string().nullable() })
  .meta({ id: 'QueueEntryInvoice' });
export type QueueEntryInvoice = z.infer<typeof QueueEntryInvoice>;

/** A rate in the print footer: the receive and give sides and when it took effect. */
export const RatesFooterItem = z
  .object({
    currency: BillingCurrency,
    receive: z.string(),
    give: z.string(),
    at: z.iso.datetime(),
  })
  .meta({ id: 'RatesFooterItem' });

export const InvoicePrintLine = z
  .object({
    name: z.string(),
    unitPrice: Money,
    quantity: z.int().min(1),
    discount: Money.nullable(),
    total: Money,
  })
  .meta({ id: 'InvoicePrintLine' });

/** A reprint («نسخة») and when it was printed. */
export const PrintCopy = z.object({ printedAt: z.iso.datetime() }).meta({ id: 'PrintCopy' });

/** The invoice on A5 (gap 36, improvement 13; criterion 31). */
export const InvoicePrint = z
  .object({
    clinicName: z.string(),
    /** The printed name and logo of «هوية العيادة والطباعة» (A-08-04). */
    branding: ReceiptBranding,
    branchName: z.string(),
    number: z.string().nullable(),
    provisionalNumber: z.int().nullable(),
    state: InvoiceState,
    issuedAt: z.iso.datetime().nullable(),
    timeZone: z.string(),
    patient: InvoicePatient,
    doctor: InvoiceDoctor,
    lines: z.array(InvoicePrintLine),
    totals: InvoiceTotals,
    /** What the reductions took off the total; null: nothing. */
    reduced: Money.nullable(),
    equivalents: Equivalents,
    /** The schedule, with `?plan=true` (A-06-07, improvement 13); null otherwise. */
    plan: Plan.nullable(),
    ratesFooter: z.array(RatesFooterItem),
    sypDisplay: z.boolean(),
    /** Set when the client asked for a reprint («نسخة»). */
    copy: PrintCopy.nullable(),
  })
  .meta({ id: 'InvoicePrint' });
export type InvoicePrint = z.infer<typeof InvoicePrint>;
