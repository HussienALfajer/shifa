// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_command_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueCommandRequest _$QueueCommandRequestFromJson(Map<String, dynamic> json) =>
    QueueCommandRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      deviceId: json['deviceId'] as String?,
    );

Map<String, dynamic> _$QueueCommandRequestToJson(
  QueueCommandRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'deviceId': ?instance.deviceId,
  'deviceTime': instance.deviceTime.toIso8601String(),
};
