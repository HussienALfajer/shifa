// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_emergency_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueEmergencyRequest _$QueueEmergencyRequestFromJson(
  Map<String, dynamic> json,
) => QueueEmergencyRequest(
  commandId: json['commandId'] as String,
  deviceTime: DateTime.parse(json['deviceTime'] as String),
  reason: $enumDecode(_$EmergencyReasonEnumMap, json['reason']),
  deviceId: json['deviceId'] as String?,
);

Map<String, dynamic> _$QueueEmergencyRequestToJson(
  QueueEmergencyRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'deviceId': ?instance.deviceId,
  'deviceTime': instance.deviceTime.toIso8601String(),
  'reason': instance.reason,
};

const _$EmergencyReasonEnumMap = {
  EmergencyReason.pain: 'pain',
  EmergencyReason.trauma: 'trauma',
  EmergencyReason.bleeding: 'bleeding',
  EmergencyReason.other: 'other',
};
