// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_log.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallLog _$CallLogFromJson(Map<String, dynamic> json) => CallLog(
  items: (json['items'] as List<dynamic>)
      .map((e) => CallLogItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextCursor: json['nextCursor'] as String?,
  summary: CallLogSummary.fromJson(json['summary'] as Map<String, dynamic>),
  timeZone: json['timeZone'] as String,
  voiceEnabled: json['voiceEnabled'] as bool,
);

Map<String, dynamic> _$CallLogToJson(CallLog instance) => <String, dynamic>{
  'items': instance.items,
  'nextCursor': instance.nextCursor,
  'summary': instance.summary,
  'timeZone': instance.timeZone,
  'voiceEnabled': instance.voiceEnabled,
};
