// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_delay_clear_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueDelayClearRequest _$QueueDelayClearRequestFromJson(
  Map<String, dynamic> json,
) => QueueDelayClearRequest(
  commandId: json['commandId'] as String,
  deviceTime: DateTime.parse(json['deviceTime'] as String),
  deviceId: json['deviceId'] as String?,
  notify: json['notify'] as bool?,
);

Map<String, dynamic> _$QueueDelayClearRequestToJson(
  QueueDelayClearRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'deviceId': ?instance.deviceId,
  'deviceTime': instance.deviceTime.toIso8601String(),
  'notify': ?instance.notify,
};
