// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'screen_realtime_token.g.dart';

@JsonSerializable()
class ScreenRealtimeToken {
  const ScreenRealtimeToken({
    required this.channels,
    required this.expiresAt,
    required this.token,
    required this.url,
  });

  factory ScreenRealtimeToken.fromJson(Map<String, Object?> json) =>
      _$ScreenRealtimeTokenFromJson(json);

  final List<String> channels;
  final DateTime expiresAt;
  final String token;
  final String url;

  Map<String, Object?> toJson() => _$ScreenRealtimeTokenToJson(this);
}
