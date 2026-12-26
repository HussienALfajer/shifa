// The words of an offline change and of the server's answer to it (slices A-05-13, A-05-16): the
// change by its type («حضر», «مراجع بدون موعد»), a conflict by its code in plain words, a
// rejection by its code. Keys only come from the API; the words are i18n's.
import type { Schemas } from '@shifa/api-client-ts';
import type { QueueKey } from '@shifa/i18n';

export const COMMAND_WORD = {
  register_patient: 'cmdRegisterPatient',
  add_walk_in: 'cmdAddWalkIn',
  arrive: 'cmdArrive',
  no_show: 'cmdNoShow',
  undo_no_show: 'cmdUndoNoShow',
  next: 'cmdNext',
  recall: 'cmdRecall',
  call: 'cmdCall',
  back_to_waiting: 'cmdBackToWaiting',
  reopen: 'cmdReopen',
  emergency: 'cmdEmergency',
  move: 'cmdMove',
  delay: 'cmdDelay',
  clear_delay: 'cmdClearDelay',
  room: 'cmdRoom',
  // A-06-08: the reception's offline billing (the web screens come with A-06-13)
  issue_invoice: 'cmdIssueInvoice',
  pay: 'cmdPay',
  deposit: 'cmdDeposit',
  refund: 'cmdRefund',
} as const satisfies Record<Schemas['OfflineCommandType'], QueueKey>;

export const CONFLICT_WORD = {
  cancelled_online: 'conflictCancelledOnline',
  not_today: 'conflictNotToday',
  outside_arrival_window: 'conflictOutsideArrivalWindow',
  invalid_transition: 'conflictInvalidTransition',
  visit_written: 'conflictVisitWritten',
  already_called: 'conflictAlreadyCalled',
  nobody_waiting: 'conflictNobodyWaiting',
  nobody_in_room: 'conflictNobodyInRoom',
  recall_too_soon: 'conflictRecallTooSoon',
  occurrence_not_live: 'conflictOccurrenceNotLive',
  stale: 'conflictStale',
  no_shift_now: 'conflictNoShiftNow',
  refund_exceeds_paid: 'conflictRefundExceedsPaid',
  invoice_voided_online: 'conflictInvoiceVoidedOnline',
  session_past_day: 'conflictSessionPastDay',
  session_closed: 'conflictSessionClosed',
} as const satisfies Record<Schemas['OfflineConflictCode'], QueueKey>;

export const REJECTED_WORD = {
  validation_failed: 'rejectedValidationFailed',
  forbidden: 'rejectedForbidden',
  not_found: 'rejectedNotFound',
  command_id_taken: 'rejectedCommandIdTaken',
  depends_on_failed: 'rejectedDependsOnFailed',
  too_old: 'rejectedTooOld',
  server_error: 'rejectedServerError',
  discount_above_limit: 'rejectedDiscountAboveLimit',
  no_session: 'rejectedNoSession',
  rate_unknown: 'rejectedRateUnknown',
} as const satisfies Record<Schemas['OfflineRejectedCode'], QueueKey>;
