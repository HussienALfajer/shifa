// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_now.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceNow _$VoiceNowFromJson(Map<String, dynamic> json) => VoiceNow(
  source: $enumDecode(_$VoiceNowSourceEnumMap, json['source']),
  until: json['until'] == null ? null : DateTime.parse(json['until'] as String),
  volume: (json['volume'] as num?)?.toInt(),
);

Map<String, dynamic> _$VoiceNowToJson(VoiceNow instance) => <String, dynamic>{
  'source': instance.source,
  'until': instance.until?.toIso8601String(),
  'volume': instance.volume,
};

const _$VoiceNowSourceEnumMap = {
  VoiceNowSource.general: 'general',
  VoiceNowSource.period: 'period',
  VoiceNowSource.mute: 'mute',
};
