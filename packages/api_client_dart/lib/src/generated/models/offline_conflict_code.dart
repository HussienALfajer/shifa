// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum OfflineConflictCode {
  @JsonValue('cancelled_online')
  cancelledOnline('cancelled_online'),
  @JsonValue('not_today')
  notToday('not_today'),
  @JsonValue('outside_arrival_window')
  outsideArrivalWindow('outside_arrival_window'),
  @JsonValue('invalid_transition')
  invalidTransition('invalid_transition'),
  @JsonValue('visit_written')
  visitWritten('visit_written'),
  @JsonValue('already_called')
  alreadyCalled('already_called'),
  @JsonValue('nobody_waiting')
  nobodyWaiting('nobody_waiting'),
  @JsonValue('nobody_in_room')
  nobodyInRoom('nobody_in_room'),
  @JsonValue('recall_too_soon')
  recallTooSoon('recall_too_soon'),
  @JsonValue('occurrence_not_live')
  occurrenceNotLive('occurrence_not_live'),
  @JsonValue('stale')
  stale('stale'),
  @JsonValue('no_shift_now')
  noShiftNow('no_shift_now'),
  @JsonValue('refund_exceeds_paid')
  refundExceedsPaid('refund_exceeds_paid'),
  @JsonValue('invoice_voided_online')
  invoiceVoidedOnline('invoice_voided_online'),
  @JsonValue('session_past_day')
  sessionPastDay('session_past_day'),
  @JsonValue('session_closed')
  sessionClosed('session_closed');

  const OfflineConflictCode(this.json);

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
