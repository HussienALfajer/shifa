// The offline-only rejections of a billing command at sync (slice A-06-08): `no_session`,
// `rate_unknown` and `discount_above_limit` belong to the upload's results, never to an HTTP answer.
import type { OFFLINE_BILLING_REJECTIONS } from '@shifa/contracts';

type OfflineBillingRejection = (typeof OFFLINE_BILLING_REJECTIONS)[number];

/** A billing command the sync rejects with one of the offline codes; stored `rejected`. */
export class OfflineRejection extends Error {
  constructor(readonly code: OfflineBillingRejection) {
    super(code);
  }
}
