// The billing on «العمل دون اتصال» (slice A-06-13; drawing `A06Sync` `pending`; contract row
// "Offline: what works, pending"): what the device can do for billing offline and what needs the
// connection, and each billing change waiting named as drawn («فاتورة مؤقتة 12: name»; the name is
// the invoice the device showed with it, kept in the outbox entry's view).
import { shownInvoice } from '../../offline/after-sync-billing.ts';
import type { OutboxEntry, StoredResult } from '../../offline/store.ts';
import { amountText } from '../invoice/view.ts';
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

/**
 * The patient the device showed with a change; a row of an earlier day («مراجع · ملف 10288») also
 * says the file number, since the day's list no longer helps to find them.
 */
export function shownPatient(text: BillingText, s: StoredResult): string {
  const patient = shownInvoice(s)?.patient;
  if (!patient) return text('syncPatientUnknown');
  return s.view.brief
    ? text('prtPatientValue', { name: patient.displayName, file: patient.fileNumber })
    : patient.displayName;
}

/**
 * A billing change the server refused (audit BIL-2): the patient the device showed with it, the
 * cash that moved («قُبض», «أُعيد») or the invoice's total, and that it must be recorded again
 * (`again`), so money in the drawer is never a bare «دفعة».
 */
export function refusedBilling(text: BillingText, s: StoredResult, again: boolean) {
  const shown = shownInvoice(s);
  const { tenders, refundLines } = s.command.payload;
  const sum = (lines: readonly { currency: string; amount: string }[]) =>
    lines.map((l) => amountText(text, { currency: l.currency, minor: l.amount })).join(' و');
  const moved =
    tenders && tenders.length > 0
      ? text('syncPaid', { amount: sum(tenders) })
      : refundLines && refundLines.length > 0
        ? text('syncReturned', { amount: sum(refundLines) })
        : shown && s.command.type === 'issue_invoice'
          ? amountText(text, shown.totals.total)
          : null;
  return {
    name: shownPatient(text, s),
    lines: [moved, again ? text('syncUnrecorded') : null].filter((l) => l !== null),
  };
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
