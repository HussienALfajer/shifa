// The billing module's tables and reads for table-access.test.ts (spec A-06; slice A-06-02
// first), kept beside it as route-matrix.billing.ts is beside the route matrix.

/** The tables the billing module owns. */
export const BILLING_OWNED: readonly string[] = [
  // A-06-02: billing setup, currency switches, expense categories, base changes (audited)
  'billingSetup',
  'currencySetting',
  'expenseCategory',
  'billingBaseChange',
  // A-06-03: exchange rates (append-only; audited per entry)
  'exchangeRate',
  // A-06-04a: the price list (services, branch prices, price history; audited per save)
  'service',
  'serviceBranchPrice',
  'servicePriceEvent',
  // A-06-04b: invoices, lines, yearly numbers, kept command ids
  'invoice',
  'invoiceLine',
  'invoiceCounter',
  'billingCommand',
  // A-06-05: cash sessions, their currencies and movements (audited per open, close, decision)
  'cashSession',
  'cashSessionCurrency',
  'cashMovement',
  // A-07-09: the photo of an expense's paper
  'cashMovementPhoto',
  // A-06-06: receipts, their lines, invoices, allocation, prints and yearly numbers
  'receipt',
  'receiptLine',
  'receiptInvoice',
  'paymentAllocation',
  'receiptPrint',
  'receiptCounter',
  // A-06-07: the patient's credit ledger, installment plans and commission rules
  'patientCreditEntry',
  'installmentPlan',
  'installment',
  'commissionRule',
  // B-02-07: whose a treatment's line is from a moment on, and what reductions took off
  'invoiceLineDoctor',
  'invoiceReduction',
  'invoiceReductionLine',
  // A-06-08: a reception device's provisional numbers and last billing snapshot
  'billingDeviceCounter',
  'auditEvent',
];

/** Tables the billing module reads outside what it owns, each with its reason. */
export const BILLING_EXCEPTIONS: Readonly<Record<string, string>> = {
  branch:
    'read: the settings list the clinic’s active branches; the context checks its branch and zone (A-06 criterion 1); the invoice print, the Z report and the receipt print name their branch (A-06-04b, A-06-05, A-06-06)',
  tenant:
    'read: the invoice print, the Z report and the receipt print show the clinic’s name (A-06 criteria 25, 31, 47; A-06-04b, A-06-05, A-06-06)',
  membership:
    'read: the settings name who saved last (contract row Read, `updatedByName`); a rate names its author (`authorName`, A-06-03); a service and its price changes name who saved (A-06-04a); a cash session names its cashier, approver and movement authors (A-06-05); a receipt names its cashier (A-06-06); the commission rules list doctors by name and the day they joined (A-06-07)',
  roleAssignment:
    'read: the commission rules list the members holding a doctor role and their branches (A-06-07 criterion 29)',
  doctorStatement:
    'read: a commission rule starts after the last approved month (A-06 criterion 53, OD-318)',
  memberDevice:
    'read: a cash session keeps the label of the registered reception device it was opened on (`deviceLabel`, A-06-05); a reception member takes money from a registered device only (`device_required`, OD-180, A-06-08)',
  dentalCharge:
    'read: an invoice names the dental plan its treatments are of (B-02-07, contract row `Invoice.planName`)',
  dentalPlanItem: 'read: as dentalCharge (B-02-07)',
  dentalPlan: 'read: as dentalCharge (B-02-07)',
  dentalDone: 'read: the teeth of a treatment’s line, of its work (B-02-08, `InvoiceLine.teeth`)',
  dentalOfferItem: 'read: as dentalDone, of an agreement’s line before any work (B-02-08)',
  queueCommand:
    'read: one command id space, so a billing write refuses an id a queue write kept (A-06-08, backlog A-06-04b)',
  offlineCommand:
    'read: one command id space, so a billing write refuses an id an offline upload kept (A-06-08)',
};
