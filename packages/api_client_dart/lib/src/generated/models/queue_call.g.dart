// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueCall _$QueueCallFromJson(Map<String, dynamic> json) => QueueCall(
  at: DateTime.parse(json['at'] as String),
  byDeviceLabel: json['byDeviceLabel'] as String?,
  callId: json['callId'] as String,
  label: json['label'] as String,
  queueId: json['queueId'] as String,
  recall: json['recall'] as bool,
  ticketNumber: (json['ticketNumber'] as num).toInt(),
);

Map<String, dynamic> _$QueueCallToJson(QueueCall instance) => <String, dynamic>{
  'at': instance.at.toIso8601String(),
  'byDeviceLabel': instance.byDeviceLabel,
  'callId': instance.callId,
  'label': instance.label,
  'queueId': instance.queueId,
  'recall': instance.recall,
  'ticketNumber': instance.ticketNumber,
};
