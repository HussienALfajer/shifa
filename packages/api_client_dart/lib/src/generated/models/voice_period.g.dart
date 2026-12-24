// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_period.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoicePeriod _$VoicePeriodFromJson(Map<String, dynamic> json) => VoicePeriod(
  from: json['from'] as String,
  to: json['to'] as String,
  volume: (json['volume'] as num?)?.toInt(),
);

Map<String, dynamic> _$VoicePeriodToJson(VoicePeriod instance) =>
    <String, dynamic>{
      'from': instance.from,
      'to': instance.to,
      'volume': instance.volume,
    };
