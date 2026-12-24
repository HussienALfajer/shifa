// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_online_rule_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveOnlineRuleRequest _$SaveOnlineRuleRequestFromJson(
  Map<String, dynamic> json,
) => SaveOnlineRuleRequest(
  approval: json['approval'] as bool,
  commandId: json['commandId'] as String,
  daysAhead: (json['daysAhead'] as num).toInt(),
  deadlineHours: (json['deadlineHours'] as num).toInt(),
  expectVersion: (json['expectVersion'] as num).toInt(),
  maxPerShift: (json['maxPerShift'] as num?)?.toInt(),
  noticeHours: (json['noticeHours'] as num).toInt(),
  onValue: json['on'] as bool,
  typeIds: (json['typeIds'] as List<dynamic>).map((e) => e as String).toList(),
);

Map<String, dynamic> _$SaveOnlineRuleRequestToJson(
  SaveOnlineRuleRequest instance,
) => <String, dynamic>{
  'approval': instance.approval,
  'commandId': instance.commandId,
  'daysAhead': instance.daysAhead,
  'deadlineHours': instance.deadlineHours,
  'expectVersion': instance.expectVersion,
  'maxPerShift': instance.maxPerShift,
  'noticeHours': instance.noticeHours,
  'on': instance.onValue,
  'typeIds': instance.typeIds,
};
