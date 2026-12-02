// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_call_entry_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueCallEntryRequest _$QueueCallEntryRequestFromJson(
  Map<String, dynamic> json,
) => QueueCallEntryRequest(
  commandId: json['commandId'] as String,
  deviceTime: DateTime.parse(json['deviceTime'] as String),
  expectVersion: (json['expectVersion'] as num).toInt(),
  deviceId: json['deviceId'] as String?,
);

Map<String, dynamic> _$QueueCallEntryRequestToJson(
  QueueCallEntryRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'deviceId': ?instance.deviceId,
  'deviceTime': instance.deviceTime.toIso8601String(),
  'expectVersion': instance.expectVersion,
};
