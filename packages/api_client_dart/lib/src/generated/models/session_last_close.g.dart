// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_last_close.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionLastClose _$SessionLastCloseFromJson(Map<String, dynamic> json) =>
    SessionLastClose(
      at: DateTime.parse(json['at'] as String),
      counted: (json['counted'] as List<dynamic>)
          .map((e) => Money.fromJson(e as Map<String, dynamic>))
          .toList(),
      sessionId: json['sessionId'] as String,
    );

Map<String, dynamic> _$SessionLastCloseToJson(SessionLastClose instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'counted': instance.counted,
      'sessionId': instance.sessionId,
    };
