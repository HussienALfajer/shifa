// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'follow_up_skipped.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FollowUpSkipped _$FollowUpSkippedFromJson(Map<String, dynamic> json) =>
    FollowUpSkipped(
      reason: $enumDecode(_$FollowUpSkipReasonEnumMap, json['reason']),
      visitId: json['visitId'] as String,
    );

Map<String, dynamic> _$FollowUpSkippedToJson(FollowUpSkipped instance) =>
    <String, dynamic>{'reason': instance.reason, 'visitId': instance.visitId};

const _$FollowUpSkipReasonEnumMap = {
  FollowUpSkipReason.booked: 'booked',
  FollowUpSkipReason.remindedRecently: 'reminded_recently',
  FollowUpSkipReason.optedOut: 'opted_out',
  FollowUpSkipReason.eventOff: 'event_off',
};
