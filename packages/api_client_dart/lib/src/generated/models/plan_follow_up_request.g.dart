// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_follow_up_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanFollowUpRequest _$PlanFollowUpRequestFromJson(Map<String, dynamic> json) =>
    PlanFollowUpRequest(
      commandId: json['commandId'] as String,
      interval: $enumDecodeNullable(
        _$FollowUpIntervalEnumMap,
        json['interval'],
      ),
      date: json['date'] as String?,
    );

Map<String, dynamic> _$PlanFollowUpRequestToJson(
  PlanFollowUpRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'date': ?instance.date,
  'interval': instance.interval,
};

const _$FollowUpIntervalEnumMap = {
  FollowUpInterval.value1w: '1w',
  FollowUpInterval.value2w: '2w',
  FollowUpInterval.value1m: '1m',
  FollowUpInterval.value3m: '3m',
  FollowUpInterval.other: 'other',
};
