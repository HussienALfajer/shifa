// The billing on «العمل دون اتصال» (slice A-06-13; drawing `A06Sync` `pending`; contract row
// "Offline: what works, pending"): what the device can do for billing offline and what needs the
// connection, and each billing change waiting named as drawn («فاتورة مؤقتة 12: name»; the name is
// the invoice the device showed with it, kept in the outbox entry's view).
import { useSignedIn } from '../../account/data.ts';
import type { ReviewRow } from '../../offline/after-sync.ts';
import {
  BILLING_COMMANDS,
  type BillingRow,
  shownInvoice,
} from '../../offline/after-sync-billing.ts';
import type { OutboxEntry, StoredResult } from '../../offline/store.ts';
import { accountAccess } from '../account-data.ts';
import { amountText } from '../invoice/view.ts';
import type { BillingText } from '../text.ts';
import { useBillingText } from '../text.ts';

const WORKS = ['worksInvoice', 'worksPay', 'worksRefund', 'worksReceipt'] as const;
const NEEDS = ['needsVoid', 'needsCash', 'needsRates', 'needsOpen'] as const;

export function BillingWorks() {
  const text = useBillingText();
  const { refund } = accountAccess(useSignedIn());
  return WORKS.filter((k) => k !== 'worksRefund' || refund).map((k) => <li key={k}>{text(k)}</li>);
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

/** The cash a change moved at the desk: taken, or given back; null when none did. */
function cashOf(text: BillingText, s: StoredResult) {
  const { tenders, refundLines } = s.command.payload;
  const lines = tenders && tenders.length > 0 ? tenders : (refundLines ?? []);
  if (lines.length === 0) return null;
  const amount = lines
    .map((l) => amountText(text, { currency: l.currency, minor: l.amount }))
    .join(' و');
  const back = lines === refundLines;
  return { amount, back, moved: text(back ? 'syncReturned' : 'syncPaid', { amount }) };
}

/**
 * «قُبض 1,500.00 ل.س»: the cash of a row whose change the server did not record, a refused payment
 * or refund, or a refund above what was paid. Null for every other row.
 */
export function unrecordedCash(text: BillingText, row: ReviewRow | BillingRow): string | null {
  const unrecorded =
    row.kind === 'rejected' ||
    (row.kind === 'billing_conflict' && row.code === 'refund_exceeds_paid');
  return unrecorded && BILLING_COMMANDS.has(row.stored.command.type)
    ? (cashOf(text, row.stored)?.moved ?? null)
    : null;
}

/**
 * A billing change the server refused (audit BIL-2): the patient the device showed with it, then
 * the cash that moved and that it is in no account, or the invoice's total, so money in the drawer
 * is never a bare «دفعة». Without `again` it may be saved already (`command_id_taken`): looked for
 * first, never recorded a second time blindly.
 */
export function refusedBilling(text: BillingText, s: StoredResult, again: boolean) {
  const shown = shownInvoice(s);
  const name = shownPatient(text, s);
  // A row of an earlier day keeps no patient id.
  const patientId = s.view.billing?.invoices[0]?.patient.id ?? null;
  const cash = cashOf(text, s);
  const total =
    shown && s.command.type === 'issue_invoice' ? amountText(text, shown.totals.total) : null;
  if (!again) {
    const number = s.view.number ?? '';
    const what = s.command.type === 'refund' ? 'syncWhatRefund' : 'syncWhatReceipt';
    const moved = cash?.moved ?? total ?? text(what, { number });
    const badge = cash === null ? null : text('syncMoneyCheckBadge');
    return { name, patientId, badge, lines: [text('syncMoneyTaken', { moved })] };
  }
  if (cash !== null) {
    const words = cash.back ? 'syncMoneyReturned' : 'syncMoneyPaid';
    return {
      name,
      patientId,
      badge: text('syncMoneyBadge'),
      lines: [text(words, { amount: cash.amount })],
    };
  }
  const lines = [total, text('syncUnrecorded')].filter((l) => l !== null);
  return { name, patientId, badge: null, lines };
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
