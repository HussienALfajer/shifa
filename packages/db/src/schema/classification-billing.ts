// The billing tables of the classification (spec A-06; slices A-06-02 to A-06-06), apart from
// classification.ts to keep that file within the length limit; it spreads them in. Every one is a
// tenant table (money is always tenant data).
import type { TableClassification } from './classification.ts';

export const BILLING_TABLES = {
  // A-06-02: billing setup — one row per clinic (version, first posting; never deleted), a branch's
  // currency switches (updated in place), expense categories (archived, never deleted) and the
  // base-currency changes with their reason (append-only).
  billing_setup: { kind: 'tenant' },
  currency_setting: { kind: 'tenant' },
  expense_category: { kind: 'tenant' },
  billing_base_change: { kind: 'tenant', access: 'append-only' },
  // A-06-03: exchange rates entered by hand, clinic and branch (append-only)
  exchange_rate: { kind: 'tenant', access: 'append-only' },
  // A-06-04a: the price list — services (deactivated, never deleted), a branch's own prices
  // (replaced and removed with the form) and each price change (append-only).
  service: { kind: 'tenant' },
  service_branch_price: { kind: 'tenant' },
  service_price_event: { kind: 'tenant', access: 'append-only' },
  // A-06-04b: invoices (voided, never deleted), their lines (a draft's replaced freely; an issued
  // invoice's change only in their lab cost), the yearly number counter (updated in place) and the
  // command ids of billing writes (append-only).
  invoice: { kind: 'tenant' },
  invoice_line: { kind: 'tenant' },
  invoice_counter: { kind: 'tenant' },
  // B-02-07: from when a line's collections count for another dentist, and what was taken off an
  // issued invoice (append-only).
  invoice_line_doctor: { kind: 'tenant', access: 'append-only' },
  invoice_reduction: { kind: 'tenant', access: 'append-only' },
  invoice_reduction_line: { kind: 'tenant', access: 'append-only' },
  billing_command: { kind: 'tenant', access: 'append-only' },
  // A-06-05: cash sessions (closed, never deleted), their currencies, the drawer's movements.
  cash_session: { kind: 'tenant' },
  cash_session_currency: { kind: 'tenant' },
  cash_movement: { kind: 'tenant', access: 'append-only' },
  // A-07-09: the photo of an expense's paper; another photo is another row (append-only).
  cash_movement_photo: { kind: 'tenant', access: 'append-only' },
  // A-06-06: receipts, their lines, the invoices they paid, the allocation to invoice lines and
  // each print (append-only: a receipt is corrected by a refund, never edited), and the yearly
  // receipt number counter (updated in place).
  receipt: { kind: 'tenant', access: 'append-only' },
  receipt_line: { kind: 'tenant', access: 'append-only' },
  receipt_invoice: { kind: 'tenant', access: 'append-only' },
  payment_allocation: { kind: 'tenant', access: 'append-only' },
  receipt_print: { kind: 'tenant', access: 'append-only' },
  receipt_counter: { kind: 'tenant' },
  // A-06-07: the patient's credit ledger (append-only), installment plans (updated in place, never
  // deleted) and their rows (retired once, never deleted), commission rules (append-only).
  patient_credit_entry: { kind: 'tenant', access: 'append-only' },
  installment_plan: { kind: 'tenant' },
  installment: {
    kind: 'tenant',
    roleAccess: {
      installment_due_read:
        'shifa_gateway (NOLOGIN) owns installments_due_clinics() (GATEWAY_FUNCTIONS) and reads the due dates through it only, to know which clinics have a reminder to send (spec A-09 criterion 8)',
    },
  },
  commission_rule: { kind: 'tenant', access: 'append-only' },
  // A-12-02: the calls about unpaid installments (append-only).
  installment_call: { kind: 'tenant', access: 'append-only' },
  // A-12-03: the doctors' approved statements, their lines and what was paid on them (append-only:
  // corrected in the next statement, or by an opposite payment).
  doctor_statement: { kind: 'tenant', access: 'append-only' },
  doctor_statement_line: { kind: 'tenant', access: 'append-only' },
  doctor_payout: { kind: 'tenant', access: 'append-only' },
} satisfies TableClassification;
