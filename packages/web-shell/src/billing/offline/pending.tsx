// The billing on «العمل دون اتصال» (slice A-06-13; drawing `A06Sync` `pending`; contract row
// "Offline: what works, pending"): what the device can do for billing offline and what needs the
// connection, and each billing change waiting named as drawn («فاتورة مؤقتة 12: name»; the name is
// the invoice the device showed with it, kept in the outbox entry's view).
import type { OutboxEntry } from '../../offline/store.ts';
import type { BillingText } from '../text.ts';
import { useBillingText } from '../text.ts';

const WORKS = ['worksInvoice', 'worksPay', 'worksRefund', 'worksReceipt'] as const;
const NEEDS = ['needsVoid', 'needsCash', 'needsRates', 'needsOpen'] as const;

export function BillingWorks() {
  const text = useBillingText();
  return WORKS.map((k) => <li key={k}>{text(k)}</li>);
}

export function BillingNeeds() {
  const text = useBillingText();
  return NEEDS.map((k) => <li key={k}>{text(k)}</li>);
}

/** «فاتورة مؤقتة 12: name», «إيصال مؤقت 7: name», «استرداد مؤقت 9: name». */
export function pendingBilling(text: BillingText, e: OutboxEntry): string {
  const name = e.view.billing?.invoices[0]?.patient.displayName ?? text('syncPatientUnknown');
  const number = e.view.number ?? '';
  const key =
    e.command.type === 'issue_invoice'
      ? 'pendingInvoice'
      : e.command.type === 'refund'
        ? 'pendingRefund'
        : 'pendingReceipt';
  return text(key, { number, name });
}
