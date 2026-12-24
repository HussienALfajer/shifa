// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_delay_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueDelayRequest _$QueueDelayRequestFromJson(Map<String, dynamic> json) =>
    QueueDelayRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      deviceId: json['deviceId'] as String?,
      minutes: (json['minutes'] as num?)?.toInt(),
      notify: json['notify'] as bool?,
      reason: $enumDecodeNullable(_$QueueDelayReasonEnumMap, json['reason']),
      started: json['started'] as bool?,
    );

Map<String, dynamic> _$QueueDelayRequestToJson(QueueDelayRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'deviceId': ?instance.deviceId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'minutes': ?instance.minutes,
      'notify': ?instance.notify,
      'reason': ?instance.reason,
      'started': ?instance.started,
    };

const _$QueueDelayReasonEnumMap = {
  QueueDelayReason.lateStart: 'late_start',
  QueueDelayReason.emergencyCase: 'emergency_case',
  QueueDelayReason.longProcedure: 'long_procedure',
  QueueDelayReason.other: 'other',
};
