// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_realtime_token.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientRealtimeToken _$PatientRealtimeTokenFromJson(
  Map<String, dynamic> json,
) => PatientRealtimeToken(
  channels: (json['channels'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  token: json['token'] as String,
  url: json['url'] as String,
);

Map<String, dynamic> _$PatientRealtimeTokenToJson(
  PatientRealtimeToken instance,
) => <String, dynamic>{
  'channels': instance.channels,
  'expiresAt': instance.expiresAt.toIso8601String(),
  'token': instance.token,
  'url': instance.url,
};
