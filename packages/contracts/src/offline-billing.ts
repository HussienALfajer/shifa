// Offline cash: the snapshot's billing block and the billing changes (spec A-06 criteria 27, 28;
// slice A-06-08; the screen contract's rows "Keep today's billing on the device" and "Changes
// since"). A reception device whose member holds `billing.charge` in the branch keeps, beside
// A-05's today, the branch's rates as last synced (`syncedAt`), today's active branch prices, the
// billing context, the member's own session without its expected balance, `drawerCash` (what the
// drawer holds per currency: kept on the device for the offline change warning, never shown and
// never sent by any other route; gap 30), today's patients' open invoices and credit, and this
// device's next provisional invoice and receipt numbers. Null for a member without
// `billing.charge` in the branch, or before billing is set up. Billing changes name an invoice, a
// receipt, the branch's rates, a service's branch price or the own session, as a fresh snapshot
// shows each; a member without `billing.charge` gets none of them (a `delete` for each it held).
import { z } from 'zod';
import { BillingContext } from './billing.ts';
import { Invoice } from './billing-invoices.ts';
import { RatesNow } from './billing-rate-shapes.ts';
import { Receipt } from './billing-receipts.ts';
import { BranchService } from './billing-services.ts';
import { SessionState } from './billing-sessions.ts';
import { BillingCurrency, Money } from './money-shapes.ts';

const Stamp = z.iso.datetime();
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** The branch's rates as the device keeps them, with the time it last took them. */
export const OfflineRates = RatesNow.extend({ syncedAt: Stamp }).meta({ id: 'OfflineRates' });
export type OfflineRates = z.infer<typeof OfflineRates>;

/** The member's own cash session in the branch that is not closed, without what it expects. */
export const OfflineSession = z
  .object({
    id: z.uuid(),
    state: SessionState,
    branchId: z.uuid(),
    /** The branch-local day it was opened on; a later day reads «لم يُغلق» (criterion 49). */
    branchDay: z.string().regex(DATE),
    openedAt: Stamp,
    currencies: z.array(BillingCurrency),
  })
  .meta({ id: 'OfflineSession' });
export type OfflineSession = z.infer<typeof OfflineSession>;

/** A patient of today's credit, in the base currency. */
export const OfflinePatientCredit = z
  .object({ patientId: z.uuid(), credit: Money })
  .meta({ id: 'OfflinePatientCredit' });
export type OfflinePatientCredit = z.infer<typeof OfflinePatientCredit>;

/** This device's next provisional numbers («فاتورة مؤقتة 12», «إيصال مؤقت 7»). */
export const OfflineBillingCounters = z
  .object({ nextInvoice: z.int().min(1), nextReceipt: z.int().min(1) })
  .meta({ id: 'OfflineBillingCounters' });
export type OfflineBillingCounters = z.infer<typeof OfflineBillingCounters>;

export const OfflineBilling = z
  .object({
    rates: OfflineRates,
    /** Today's active services as the branch charges them. */
    services: z.array(BranchService),
    context: BillingContext,
    session: OfflineSession.nullable(),
    /** What the own session's drawer holds per currency (never shown; gap 30). */
    drawerCash: z.array(Money),
    /** Today's patients' invoices that are a draft, issued or partly paid. */
    openInvoices: z.array(Invoice),
    patientCredit: z.array(OfflinePatientCredit),
    counters: OfflineBillingCounters,
  })
  .meta({ id: 'OfflineBilling' });
export type OfflineBilling = z.infer<typeof OfflineBilling>;

// Billing changes. `invoice` and `receipt` (id: theirs) replace or remove the row; `rate` (id: the
// branch) replaces the rates; `service` (id: the service) replaces or removes a branch price;
// `session` (id: the session) replaces the own session or removes it (closed, or not the member's).
const changeOf = <E extends string, D extends z.ZodType>(entity: E, data: D, id: string) =>
  z
    .object({
      entity: z.literal(entity),
      id: z.uuid(),
      op: z.enum(['upsert', 'delete']),
      data: data.nullable(),
    })
    .meta({ id });

export const OfflineInvoiceChange = changeOf('invoice', Invoice, 'OfflineInvoiceChange');
export const OfflineReceiptChange = changeOf('receipt', Receipt, 'OfflineReceiptChange');
export const OfflineRateChange = changeOf('rate', OfflineRates, 'OfflineRateChange');
export const OfflineServiceChange = changeOf('service', BranchService, 'OfflineServiceChange');
export const OfflineSessionChange = changeOf('session', OfflineSession, 'OfflineSessionChange');

export const OFFLINE_BILLING_ENTITIES = [
  'invoice',
  'receipt',
  'rate',
  'service',
  'session',
] as const;

export const billingChangeVariants = {
  invoice: OfflineInvoiceChange,
  receipt: OfflineReceiptChange,
  rate: OfflineRateChange,
  service: OfflineServiceChange,
  session: OfflineSessionChange,
} as const;

export type OfflineBillingChange =
  | z.infer<typeof OfflineInvoiceChange>
  | z.infer<typeof OfflineReceiptChange>
  | z.infer<typeof OfflineRateChange>
  | z.infer<typeof OfflineServiceChange>
  | z.infer<typeof OfflineSessionChange>;

/** The billing change data shapes, for the one wire object of `OfflineChange`. */
export const OFFLINE_BILLING_DATA = [
  Invoice,
  Receipt,
  OfflineRates,
  BranchService,
  OfflineSession,
] as const;
