// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceSettings _$VoiceSettingsFromJson(Map<String, dynamic> json) =>
    VoiceSettings(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$VoiceActionEnumMap, e))
          .toList(),
      enabled: json['enabled'] as bool,
      periods: (json['periods'] as List<dynamic>)
          .map((e) => VoicePeriod.fromJson(e as Map<String, dynamic>))
          .toList(),
      rooms: (json['rooms'] as List<dynamic>)
          .map((e) => VoiceRoom.fromJson(e as Map<String, dynamic>))
          .toList(),
      screens: (json['screens'] as List<dynamic>)
          .map((e) => VoiceScreen.fromJson(e as Map<String, dynamic>))
          .toList(),
      times: (json['times'] as num).toInt(),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
      volume: (json['volume'] as num).toInt(),
    );

Map<String, dynamic> _$VoiceSettingsToJson(VoiceSettings instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'enabled': instance.enabled,
      'periods': instance.periods,
      'rooms': instance.rooms,
      'screens': instance.screens,
      'times': instance.times,
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'volume': instance.volume,
    };

const _$VoiceActionEnumMap = {VoiceAction.save: 'save'};
