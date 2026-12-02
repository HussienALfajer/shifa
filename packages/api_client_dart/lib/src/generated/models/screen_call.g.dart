// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenCall _$ScreenCallFromJson(Map<String, dynamic> json) => ScreenCall(
  at: DateTime.parse(json['at'] as String),
  callId: json['callId'] as String,
  label: json['label'] as String,
  recall: json['recall'] as bool,
  ticketNumber: (json['ticketNumber'] as num).toInt(),
);

Map<String, dynamic> _$ScreenCallToJson(ScreenCall instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'callId': instance.callId,
      'label': instance.label,
      'recall': instance.recall,
      'ticketNumber': instance.ticketNumber,
    };
