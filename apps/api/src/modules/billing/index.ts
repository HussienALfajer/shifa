// Public surface of the billing module: other code imports from here, never from its files.
export {
  type Agreed,
  type AgreementOf,
  issueAgreement,
} from './agreement-invoices.ts';
export { BillingModule } from './billing.module.ts';
export {
  COMMISSION_ZONE,
  type DoctorRow,
  doctorRows,
  type RuleRow,
  rulesOf,
  ruleWire,
} from './commission-store.ts';
export { creditBalance } from './credit-store.ts';
export {
  holdCurrencies,
  type ListedTreatment,
  listedTreatments,
  PLAN_CURRENCIES_PORT,
  type PlanCurrenciesPort,
  treatmentsOfClinic,
} from './dental-price-list.ts';
export type { LineWriter } from './draft-restate.ts';
export { assertMayRefund } from './excess-back.ts';
export {
  assertBillingDevice,
  readReach,
  visibleInvoiceCharts,
  writeReach,
} from './invoice-access.ts';
export { assertPriced } from './invoice-checks.ts';
export { type Reducing, reduceInvoice, reductionsBy } from './invoice-reduce.ts';
export { dueOf, invoiceViews, memberNames, numberText, userNames } from './invoices-store.ts';
export { heldBillingCommand } from './invoices-writes.ts';
export { type LabCost, labCostsGone } from './lab-costs.ts';
export {
  type OfflineBillingResult,
  offlineIssue,
} from './offline-billing-apply.ts';
export { auditRefused } from './offline-billing-audit.ts';
export { offlineReceive } from './offline-billing-pay.ts';
export { offlineRefund } from './offline-billing-refund.ts';
export {
  type BillingChangeRow,
  isBillingChange,
  offlineBillingChanges,
} from './offline-changes.ts';
export { OfflineRejection } from './offline-rejection.ts';
export {
  type BillingSnapshotRead,
  chargesIn,
  markDeviceSnapshot,
  offlineBilling,
} from './offline-snapshot.ts';
export { netOfLines } from './payment-rules.ts';
export {
  drawerFor,
  heldIn,
  type PayoutMoney,
  payoutMoney,
  seesHeld,
  writePayoutMovement,
} from './payout-drawer.ts';
export {
  type InvoiceBrief,
  type InvoiceHead,
  invoiceBriefs,
  invoiceHeads,
  type LineMoney,
  lineMoneyOf,
  overdueTogether,
  patientOverdue,
} from './plan-accounts.ts';
export { fill, type InstallmentRow } from './plans-store.ts';
export { appointmentInvoices } from './queue-invoices.ts';
export {
  type RateSeries,
  rateHistory,
  receiveSeries,
  type SeriesRow,
  seriesAt,
  UNIT_SERIES,
} from './rate-series.ts';
export { receiptNumber } from './receipts-store.ts';
export { type CutInvoice, cutAmounts, cutInvoices } from './reduction-plan.ts';
export { afterCount } from './sessions-late.ts';
export { billingValues } from './settings-store.ts';
export { type ShownPrice, shownPrices } from './shown-prices.ts';
export {
  addTreatmentLine,
  giveLineTo,
  type HeldInvoice,
  holdInvoices,
  lineCosts,
  removeTreatmentLine,
  resizeTreatmentLine,
  type TreatmentLine,
} from './treatment-lines.ts';
export {
  type ChargedLine,
  type PatientVisit,
  TREATMENT_LINES_PORT,
  type TreatmentLinesPort,
} from './treatment-lines-port.ts';
export { giveTypedLines } from './typed-back.ts';
export { type LineLeft, type Typed, takeTypedLines, typedUnitsIssued } from './typed-lines.ts';
export { VISIT_INVOICES_PORT, type VisitInvoicesPort } from './visit-invoices-port.ts';
export {
  addVisitService,
  hasVisitServices,
  removeVisitService,
  type VisitLine,
  visitLines,
  visitLineViews,
  visitServiceChoices,
  visitsWithServices,
} from './visit-services.ts';
export {
  awaitingSessions,
  currenciesWithoutRate,
  hasPricedService,
  openSessions,
  ownPastDay,
  staleRates,
  unpaidTodayRows,
} from './waiting.ts';
