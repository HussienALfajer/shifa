// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenCall _$ScreenCallFromJson(Map<String, dynamic> json) => ScreenCall(
  at: DateTime.parse(json['at'] as String),
  callId: json['callId'] as String,
  label: json['label'] as String,
  phraseKey: json['phraseKey'] as String?,
  recall: json['recall'] as bool,
  reported: json['reported'] as bool,
  ticketNumber: (json['ticketNumber'] as num).toInt(),
  undone: json['undone'] as bool,
);

Map<String, dynamic> _$ScreenCallToJson(ScreenCall instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'callId': instance.callId,
      'label': instance.label,
      'phraseKey': instance.phraseKey,
      'recall': instance.recall,
      'reported': instance.reported,
      'ticketNumber': instance.ticketNumber,
      'undone': instance.undone,
    };
