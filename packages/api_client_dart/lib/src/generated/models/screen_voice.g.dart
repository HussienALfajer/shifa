// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_voice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenVoice _$ScreenVoiceFromJson(Map<String, dynamic> json) => ScreenVoice(
  mutedUntil: json['mutedUntil'] == null
      ? null
      : DateTime.parse(json['mutedUntil'] as String),
  packVersion: json['packVersion'] as String,
  periods: (json['periods'] as List<dynamic>)
      .map((e) => VoicePeriod.fromJson(e as Map<String, dynamic>))
      .toList(),
  speaks: json['speaks'] as bool,
  times: (json['times'] as num).toInt(),
  volume: (json['volume'] as num).toInt(),
);

Map<String, dynamic> _$ScreenVoiceToJson(ScreenVoice instance) =>
    <String, dynamic>{
      'mutedUntil': instance.mutedUntil?.toIso8601String(),
      'packVersion': instance.packVersion,
      'periods': instance.periods,
      'speaks': instance.speaks,
      'times': instance.times,
      'volume': instance.volume,
    };
