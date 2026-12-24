// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_delay.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueDelay _$QueueDelayFromJson(Map<String, dynamic> json) => QueueDelay(
  minutes: (json['minutes'] as num?)?.toInt(),
  reason: $enumDecodeNullable(_$QueueDelayReasonEnumMap, json['reason']),
  recordedAt: DateTime.parse(json['recordedAt'] as String),
  recordedByName: json['recordedByName'] as String?,
  started: json['started'] as bool,
  told: json['told'] == null
      ? null
      : QueueDelayTold.fromJson(json['told'] as Map<String, dynamic>),
);

Map<String, dynamic> _$QueueDelayToJson(QueueDelay instance) =>
    <String, dynamic>{
      'minutes': instance.minutes,
      'reason': instance.reason,
      'recordedAt': instance.recordedAt.toIso8601String(),
      'recordedByName': instance.recordedByName,
      'started': instance.started,
      'told': instance.told,
    };

const _$QueueDelayReasonEnumMap = {
  QueueDelayReason.lateStart: 'late_start',
  QueueDelayReason.emergencyCase: 'emergency_case',
  QueueDelayReason.longProcedure: 'long_procedure',
  QueueDelayReason.other: 'other',
};
