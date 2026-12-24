// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_rule.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineRule _$OnlineRuleFromJson(Map<String, dynamic> json) => OnlineRule(
  approval: json['approval'] as bool,
  branch: OnlineBranch.fromJson(json['branch'] as Map<String, dynamic>),
  daysAhead: (json['daysAhead'] as num).toInt(),
  deadlineHours: (json['deadlineHours'] as num).toInt(),
  doctor: OnlineDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  listing: Listing.fromJson(json['listing'] as Map<String, dynamic>),
  maxPerShift: (json['maxPerShift'] as num?)?.toInt(),
  modes: (json['modes'] as List<dynamic>)
      .map((e) => $enumDecode(_$OnlineModeEnumMap, e))
      .toList(),
  noticeHours: (json['noticeHours'] as num).toInt(),
  onValue: json['on'] as bool,
  scheduleId: json['scheduleId'] as String,
  typeIds: (json['typeIds'] as List<dynamic>).map((e) => e as String).toList(),
  types: (json['types'] as List<dynamic>)
      .map((e) => OnlineType.fromJson(e as Map<String, dynamic>))
      .toList(),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$OnlineRuleToJson(OnlineRule instance) =>
    <String, dynamic>{
      'approval': instance.approval,
      'branch': instance.branch,
      'daysAhead': instance.daysAhead,
      'deadlineHours': instance.deadlineHours,
      'doctor': instance.doctor,
      'listing': instance.listing,
      'maxPerShift': instance.maxPerShift,
      'modes': instance.modes,
      'noticeHours': instance.noticeHours,
      'on': instance.onValue,
      'scheduleId': instance.scheduleId,
      'typeIds': instance.typeIds,
      'types': instance.types,
      'version': instance.version,
    };

const _$OnlineModeEnumMap = {
  OnlineMode.slots: 'slots',
  OnlineMode.queue: 'queue',
};
