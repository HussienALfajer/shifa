// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_voice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueVoice _$QueueVoiceFromJson(Map<String, dynamic> json) => QueueVoice(
  now: VoiceNow.fromJson(json['now'] as Map<String, dynamic>),
  pack: json['pack'] == null
      ? null
      : VoicePackInUse.fromJson(json['pack'] as Map<String, dynamic>),
  phrases: (json['phrases'] as List<dynamic>)
      .map((e) => VoicePhrase.fromJson(e as Map<String, dynamic>))
      .toList(),
  settings: VoiceSettings.fromJson(json['settings'] as Map<String, dynamic>),
);

Map<String, dynamic> _$QueueVoiceToJson(QueueVoice instance) =>
    <String, dynamic>{
      'now': instance.now,
      'pack': instance.pack,
      'phrases': instance.phrases,
      'settings': instance.settings,
    };
