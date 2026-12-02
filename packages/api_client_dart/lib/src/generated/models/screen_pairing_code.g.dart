// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_pairing_code.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenPairingCode _$ScreenPairingCodeFromJson(Map<String, dynamic> json) =>
    ScreenPairingCode(
      code: json['code'] as String,
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      pollToken: json['pollToken'] as String,
    );

Map<String, dynamic> _$ScreenPairingCodeToJson(ScreenPairingCode instance) =>
    <String, dynamic>{
      'code': instance.code,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'pollToken': instance.pollToken,
    };
