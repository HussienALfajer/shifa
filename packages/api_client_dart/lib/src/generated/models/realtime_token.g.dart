// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'realtime_token.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RealtimeToken _$RealtimeTokenFromJson(Map<String, dynamic> json) =>
    RealtimeToken(
      channels: (json['channels'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      token: json['token'] as String,
      url: json['url'] as String,
    );

Map<String, dynamic> _$RealtimeTokenToJson(RealtimeToken instance) =>
    <String, dynamic>{
      'channels': instance.channels,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'token': instance.token,
      'url': instance.url,
    };
