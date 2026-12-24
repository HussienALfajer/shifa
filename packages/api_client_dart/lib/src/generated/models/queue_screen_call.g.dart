// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_screen_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueScreenCall _$QueueScreenCallFromJson(Map<String, dynamic> json) =>
    QueueScreenCall(
      at: DateTime.parse(json['at'] as String),
      label: json['label'] as String,
      number: (json['number'] as num).toInt(),
      result: json['result'] == null
          ? null
          : CallResult.fromJson(json['result'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$QueueScreenCallToJson(QueueScreenCall instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'label': instance.label,
      'number': instance.number,
      'result': instance.result,
    };
