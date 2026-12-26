// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_conflict.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineConflict _$OfflineConflictFromJson(Map<String, dynamic> json) =>
    OfflineConflict(
      code: $enumDecode(_$OfflineConflictCodeEnumMap, json['code']),
      detail: OfflineConflictDetail.fromJson(
        json['detail'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$OfflineConflictToJson(OfflineConflict instance) =>
    <String, dynamic>{'code': instance.code, 'detail': instance.detail};

const _$OfflineConflictCodeEnumMap = {
  OfflineConflictCode.cancelledOnline: 'cancelled_online',
  OfflineConflictCode.notToday: 'not_today',
  OfflineConflictCode.outsideArrivalWindow: 'outside_arrival_window',
  OfflineConflictCode.invalidTransition: 'invalid_transition',
  OfflineConflictCode.visitWritten: 'visit_written',
  OfflineConflictCode.alreadyCalled: 'already_called',
  OfflineConflictCode.nobodyWaiting: 'nobody_waiting',
  OfflineConflictCode.nobodyInRoom: 'nobody_in_room',
  OfflineConflictCode.recallTooSoon: 'recall_too_soon',
  OfflineConflictCode.occurrenceNotLive: 'occurrence_not_live',
  OfflineConflictCode.stale: 'stale',
  OfflineConflictCode.noShiftNow: 'no_shift_now',
  OfflineConflictCode.refundExceedsPaid: 'refund_exceeds_paid',
  OfflineConflictCode.invoiceVoidedOnline: 'invoice_voided_online',
  OfflineConflictCode.sessionPastDay: 'session_past_day',
  OfflineConflictCode.sessionClosed: 'session_closed',
};
