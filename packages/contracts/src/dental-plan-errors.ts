// The error codes of dental plans (B-02-02), a part of `ErrorCode` (errors.ts).
export const DENTAL_PLAN_ERRORS = [
  // A record of the chart another plan holds (with `held`); one that is not planned any more, or that
  // the treatment does not fit (with `recordIds`); on offering, one that ended, and a treatment
  // switched off or in a currency the branch does not take (with `itemIds`)
  'record_held',
  'record_changed',
  'record_ended',
  'service_off',
  // a discount above the clinic's limit without `billing.discount.above_limit` (with `limitPct`)
  'discount_limit',
  // an answer: to an offer that is not the latest, after its last day, of a stopped plan, about a
  // treatment that is done (with `itemIds`), a yes in a currency the branch switched off
  'offer_changed',
  'offer_expired',
  'plan_stopped',
  'item_done',
  'currency_off',
  // billing settings: a currency switched off that accepted treatments hold (with `plans`)
  'currency_in_use',
] as const;
