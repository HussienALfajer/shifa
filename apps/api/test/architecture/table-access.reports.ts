// The reports module's tables and reads for table-access.test.ts (spec A-12; slice A-12-02). Its
// contexts keep their tables: a report only sums and lists them, in the reader's branches.

/**
 * The tables the reports module owns: the calls about installments, the doctors' statements and
 * their payments (append-only), and the reports asked for as files; audit rows are written in the
 * change's transaction.
 */
export const REPORTS_OWNED: readonly string[] = [
  'installmentCall',
  'doctorStatement',
  'doctorStatementLine',
  'doctorPayout',
  'reportFile',
  'auditEvent',
];

const REVENUE = 'read: «الإيراد والتحصيل» and its reconciliation (A-12 criteria 8 to 10)';
const REDUCED =
  'read: what a reduction takes off counts on its own day, and what it moves between lines for whom it is (B-02b criteria 21, 22)';
const DEBTS = 'read: «الذمم» and «الأقساط» age what is owed now (A-12 criteria 11, 12)';
const DRAWERS = 'read: «المصاريف» and «إغلاقات الصناديق» (A-12 criteria 13, 15)';
const VISITS =
  'read: «المواعيد والحضور», «المرضى الجدد» and «المتابعات» count them, no clinical field (A-12 criteria 23 to 26)';

export const REPORTS_EXCEPTIONS: Readonly<Record<string, string>> = {
  branch: 'read: a report covers the reader’s branches, each by its own days (A-12 criteria 1, 6)',
  invoice: REVENUE,
  invoiceLine: REVENUE,
  invoiceReduction: REDUCED,
  invoiceReductionLine: REDUCED,
  receipt: REVENUE,
  receiptLine: REVENUE,
  receiptInvoice: REVENUE,
  paymentAllocation: REVENUE,
  patientCreditEntry: REVENUE,
  billingCommand: 'read: the moment a receipt was taken offline (A-12, edge cases)',
  service: 'read: a group by service shows its name (A-12 criterion 8)',
  exchangeRate: 'read: what the gap between the two rates earned on change (A-12 criterion 14)',
  installmentPlan: DEBTS,
  installment: DEBTS,
  cashSession: DRAWERS,
  cashSessionCurrency: DRAWERS,
  cashMovement: DRAWERS,
  cashMovementPhoto: DRAWERS,
  expenseCategory: DRAWERS,
  membership:
    'read: a payment to a doctor names them among the drawer’s expenses (A-12 criterion 21)',
  commissionRule: 'read: a settled collection keeps the rule it was settled by (A-12 criterion 18)',
  permissionOverride: 'read: whether the doctor is shown the open month (A-12 criterion 50)',
  appointment: VISITS,
  patient: VISITS,
  patientTreatingDoctor: VISITS,
  visitFollowUp: VISITS,
};

/** The home page owns no table and reads the other modules' lists through their surfaces (A-13-02). */
export const HOME_EXCEPTIONS: Readonly<Record<string, string>> = {
  branch:
    'read: the branches a member covers, their names and zones, for the page’s lines and days (A-13 criteria 9, 23)',
};
