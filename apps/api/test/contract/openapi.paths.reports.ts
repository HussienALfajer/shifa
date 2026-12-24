// The production document's report routes (A-12), for openapi.test.ts.
export const REPORT_PATHS = [
  '/reports',
  '/reports/files',
  '/reports/files/{id}/link',
  '/reports/installments/{installmentId}/calls',
  '/reports/{key}',
  '/reports/{key}/rows',
];

/** The doctors' statements and their payments (A-12-03). */
export const COMMISSION_PATHS = [
  '/commissions/live/{memberId}',
  '/commissions/mine',
  '/commissions/mine/{month}',
  '/commissions/payouts/{id}/reverse',
  '/commissions/statements',
  '/commissions/statements/{memberId}/{month}',
  '/commissions/statements/{memberId}/{month}/approve',
  '/commissions/statements/{memberId}/{month}/payouts',
  '/commissions/statements/{memberId}/{month}/payouts/preview',
];
