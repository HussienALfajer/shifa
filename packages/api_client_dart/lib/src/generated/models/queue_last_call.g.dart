// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_last_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueLastCall _$QueueLastCallFromJson(Map<String, dynamic> json) =>
    QueueLastCall(
      at: DateTime.parse(json['at'] as String),
      deviceLabel: json['deviceLabel'] as String?,
      number: (json['number'] as num).toInt(),
    );

Map<String, dynamic> _$QueueLastCallToJson(QueueLastCall instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'deviceLabel': instance.deviceLabel,
      'number': instance.number,
    };
