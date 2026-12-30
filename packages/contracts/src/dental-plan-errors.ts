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
  // the app (B-02-04): a plan never offered; an answer while the clinic has a newer offer it did not
  // send, about another adult, of a holder under 18, or without the lock passed again
  'not_offered',
  'newer_not_sent',
  'other_adult',
  'guardian_needed',
  'lock_needed',
  // reception (B-02-04): booking a treatment the patient has not accepted, or one that has a
  // standing appointment (with `itemIds`); an answer another member followed up (with
  // `answerHandled`)
  'item_not_accepted',
  'item_booked',
  'already_handled',
  // charging (B-02-07): a treatment that is on an invoice (with `itemIds`), and a line of a treatment,
  // which the drawer does not change; an invoice with a reduction, which is not opened again; money
  // back without `billing.refund`; an agreement that does not add up (with `difference`); a row of
  // «حسابات تحتاج مراجعة» somebody ended (with `reviewEnded`)
  'item_charged',
  'line_of_plan',
  'has_reductions',
  // the visit has another draft in that currency (with `invoiceId`): one for each
  'draft_exists',
  'refund_forbidden',
  'does_not_add_up',
  'ended',
  // billing settings: a currency switched off that accepted treatments hold (with `plans`)
  'currency_in_use',
] as const;
