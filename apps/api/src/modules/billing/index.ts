// Public surface of the billing module: other code imports from here, never from its files.
export { BillingModule } from './billing.module.ts';
export { heldBillingCommand } from './invoices-writes.ts';
export {
  type OfflineBillingResult,
  offlineIssue,
} from './offline-billing-apply.ts';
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
export { appointmentInvoices } from './queue-invoices.ts';
export { type ShownPrice, shownPrices } from './shown-prices.ts';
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
