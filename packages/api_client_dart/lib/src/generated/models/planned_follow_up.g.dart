// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'planned_follow_up.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlannedFollowUp _$PlannedFollowUpFromJson(Map<String, dynamic> json) =>
    PlannedFollowUp(
      date: json['date'] as String,
      interval: $enumDecode(_$BundleFollowUpEnumMap, json['interval']),
    );

Map<String, dynamic> _$PlannedFollowUpToJson(PlannedFollowUp instance) =>
    <String, dynamic>{'date': instance.date, 'interval': instance.interval};

const _$BundleFollowUpEnumMap = {
  BundleFollowUp.value1w: '1w',
  BundleFollowUp.value2w: '2w',
  BundleFollowUp.value1m: '1m',
  BundleFollowUp.value3m: '3m',
};
