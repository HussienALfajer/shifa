// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_planned_follow_up.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitPlannedFollowUp _$VisitPlannedFollowUpFromJson(
  Map<String, dynamic> json,
) => VisitPlannedFollowUp(
  date: json['date'] as String,
  interval: $enumDecode(_$FollowUpIntervalEnumMap, json['interval']),
);

Map<String, dynamic> _$VisitPlannedFollowUpToJson(
  VisitPlannedFollowUp instance,
) => <String, dynamic>{'date': instance.date, 'interval': instance.interval};

const _$FollowUpIntervalEnumMap = {
  FollowUpInterval.value1w: '1w',
  FollowUpInterval.value2w: '2w',
  FollowUpInterval.value1m: '1m',
  FollowUpInterval.value3m: '3m',
  FollowUpInterval.other: 'other',
};
