// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_last_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueLastCall _$QueueLastCallFromJson(Map<String, dynamic> json) =>
    QueueLastCall(
      at: DateTime.parse(json['at'] as String),
      callId: json['callId'] as String,
      confirm: json['confirm'] == null
          ? null
          : CallConfirm.fromJson(json['confirm'] as Map<String, dynamic>),
      deviceLabel: json['deviceLabel'] as String?,
      number: (json['number'] as num).toInt(),
      phraseKey: json['phraseKey'] as String?,
    );

Map<String, dynamic> _$QueueLastCallToJson(QueueLastCall instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'callId': instance.callId,
      'confirm': instance.confirm,
      'deviceLabel': instance.deviceLabel,
      'number': instance.number,
      'phraseKey': instance.phraseKey,
    };
