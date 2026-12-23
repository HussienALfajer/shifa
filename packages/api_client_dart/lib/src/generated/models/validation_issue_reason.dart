// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ValidationIssueReason {
  @JsonValue('time_zone')
  timeZone('time_zone'),
  @JsonValue('overlap_same_day')
  overlapSameDay('overlap_same_day'),
  @JsonValue('end_before_start')
  endBeforeStart('end_before_start'),
  @JsonValue('after_midnight')
  afterMidnight('after_midnight'),
  @JsonValue('shorter_than_step')
  shorterThanStep('shorter_than_step'),
  @JsonValue('capacity_range')
  capacityRange('capacity_range'),
  @JsonValue('effective_date')
  effectiveDate('effective_date'),
  @JsonValue('range')
  range('range'),
  @JsonValue('past')
  past('past'),
  @JsonValue('not_offered')
  notOffered('not_offered'),
  @JsonValue('room_not_of_type')
  roomNotOfType('room_not_of_type'),
  @JsonValue('too_short')
  tooShort('too_short'),
  @JsonValue('move_target')
  moveTarget('move_target'),
  @JsonValue('show_by')
  showBy('show_by'),
  @JsonValue('last_currency')
  lastCurrency('last_currency'),
  @JsonValue('override_max_bound')
  overrideMaxBound('override_max_bound'),
  @JsonValue('max_categories')
  maxCategories('max_categories'),
  @JsonValue('cash_unit')
  cashUnit('cash_unit'),
  @JsonValue('percent')
  percent('percent'),
  @JsonValue('give_above_receive')
  giveAboveReceive('give_above_receive'),
  @JsonValue('old_pound')
  oldPound('old_pound'),
  @JsonValue('not_today')
  notToday('not_today'),
  @JsonValue('base_currency')
  baseCurrency('base_currency'),
  @JsonValue('currency_off')
  currencyOff('currency_off'),
  @JsonValue('branch_scope')
  branchScope('branch_scope'),
  @JsonValue('reason_required')
  reasonRequired('reason_required'),
  @JsonValue('rate')
  rate('rate'),
  @JsonValue('override_out_of_bound')
  overrideOutOfBound('override_out_of_bound'),
  @JsonValue('branch_price_currency')
  branchPriceCurrency('branch_price_currency'),
  @JsonValue('price_required')
  priceRequired('price_required'),
  @JsonValue('branch')
  branch('branch'),
  @JsonValue('appointment_type')
  appointmentType('appointment_type'),
  @JsonValue('inactive_with_types')
  inactiveWithTypes('inactive_with_types'),
  @JsonValue('discount_value')
  discountValue('discount_value'),
  @JsonValue('archived_category')
  archivedCategory('archived_category'),
  @JsonValue('count_currency')
  countCurrency('count_currency'),
  @JsonValue('note_value')
  noteValue('note_value'),
  @JsonValue('transfer_currency')
  transferCurrency('transfer_currency'),
  @JsonValue('transfer_reference')
  transferReference('transfer_reference'),
  @JsonValue('allocation_sum')
  allocationSum('allocation_sum'),
  @JsonValue('allocation_line')
  allocationLine('allocation_line'),
  @JsonValue('invoice_patient')
  invoicePatient('invoice_patient'),
  @JsonValue('invoice_branch')
  invoiceBranch('invoice_branch'),
  @JsonValue('duplicate_invoice')
  duplicateInvoice('duplicate_invoice'),
  @JsonValue('change_currency')
  changeCurrency('change_currency'),
  @JsonValue('override_non_cash')
  overrideNonCash('override_non_cash'),
  @JsonValue('transfer_over_due')
  transferOverDue('transfer_over_due'),
  @JsonValue('credit_over_due')
  creditOverDue('credit_over_due'),
  @JsonValue('deposit_target')
  depositTarget('deposit_target'),
  @JsonValue('plan_sum_mismatch')
  planSumMismatch('plan_sum_mismatch'),
  @JsonValue('past_due_date')
  pastDueDate('past_due_date'),
  @JsonValue('refund_currency')
  refundCurrency('refund_currency'),
  @JsonValue('refund_target')
  refundTarget('refund_target'),
  @JsonValue('pct_range')
  pctRange('pct_range'),
  @JsonValue('lab_pct_range')
  labPctRange('lab_pct_range'),
  @JsonValue('before_month_start')
  beforeMonthStart('before_month_start'),
  @JsonValue('not_a_doctor')
  notADoctor('not_a_doctor'),
  @JsonValue('rule_date_taken')
  ruleDateTaken('rule_date_taken'),
  @JsonValue('appointment_not_in_room')
  appointmentNotInRoom('appointment_not_in_room'),
  @JsonValue('visit_type_required')
  visitTypeRequired('visit_type_required'),
  @JsonValue('unknown_link_id')
  unknownLinkId('unknown_link_id'),
  @JsonValue('section_too_long')
  sectionTooLong('section_too_long'),
  @JsonValue('scale')
  scale('scale'),
  @JsonValue('systolic_not_above')
  systolicNotAbove('systolic_not_above'),
  @JsonValue('taken_at')
  takenAt('taken_at'),
  @JsonValue('visit_or_appointment')
  visitOrAppointment('visit_or_appointment'),
  @JsonValue('appointment_not_arrived')
  appointmentNotArrived('appointment_not_arrived'),
  @JsonValue('low_above_high')
  lowAboveHigh('low_above_high'),
  @JsonValue('outside_limits')
  outsideLimits('outside_limits'),
  @JsonValue('band_not_classified')
  bandNotClassified('band_not_classified'),
  @JsonValue('hours_range')
  hoursRange('hours_range'),
  @JsonValue('not_lateral')
  notLateral('not_lateral'),
  @JsonValue('unknown_diagnosis')
  unknownDiagnosis('unknown_diagnosis'),
  @JsonValue('future_date')
  futureDate('future_date'),
  @JsonValue('before_since')
  beforeSince('before_since'),
  @JsonValue('reason_too_short')
  reasonTooShort('reason_too_short'),
  @JsonValue('history_field')
  historyField('history_field'),
  @JsonValue('expected_date_past')
  expectedDatePast('expected_date_past'),
  @JsonValue('future_year')
  futureYear('future_year'),
  @JsonValue('missing_reason')
  missingReason('missing_reason'),
  @JsonValue('history_full')
  historyFull('history_full'),
  @JsonValue('not_copied')
  notCopied('not_copied'),
  @JsonValue('ids_mismatch')
  idsMismatch('ids_mismatch'),
  @JsonValue('follow_up_patient')
  followUpPatient('follow_up_patient'),
  @JsonValue('empty_visit')
  emptyVisit('empty_visit'),
  @JsonValue('missing_other_reason')
  missingOtherReason('missing_other_reason'),
  @JsonValue('chunk_size')
  chunkSize('chunk_size'),
  @JsonValue('paper_date_future')
  paperDateFuture('paper_date_future'),
  @JsonValue('include_hidden_not_allowed')
  includeHiddenNotAllowed('include_hidden_not_allowed'),
  @JsonValue('missing_note')
  missingNote('missing_note');

  const ValidationIssueReason(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
