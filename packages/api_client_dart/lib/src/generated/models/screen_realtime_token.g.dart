// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_realtime_token.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenRealtimeToken _$ScreenRealtimeTokenFromJson(Map<String, dynamic> json) =>
    ScreenRealtimeToken(
      channels: (json['channels'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      token: json['token'] as String,
      url: json['url'] as String,
    );

Map<String, dynamic> _$ScreenRealtimeTokenToJson(
  ScreenRealtimeToken instance,
) => <String, dynamic>{
  'channels': instance.channels,
  'expiresAt': instance.expiresAt.toIso8601String(),
  'token': instance.token,
  'url': instance.url,
};
