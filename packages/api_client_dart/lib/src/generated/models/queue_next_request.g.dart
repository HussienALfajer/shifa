// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_next_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueNextRequest _$QueueNextRequestFromJson(Map<String, dynamic> json) =>
    QueueNextRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      deviceId: json['deviceId'] as String?,
      expectVersion: (json['expectVersion'] as num?)?.toInt(),
    );

Map<String, dynamic> _$QueueNextRequestToJson(QueueNextRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'deviceId': ?instance.deviceId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'expectVersion': ?instance.expectVersion,
    };
