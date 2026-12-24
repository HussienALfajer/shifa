// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_clip.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceClip _$VoiceClipFromJson(Map<String, dynamic> json) => VoiceClip(
  group: $enumDecode(_$VoiceClipGroupEnumMap, json['group']),
  key: json['key'] as String,
  mark: json['mark'] == null
      ? null
      : VoiceClipMark.fromJson(json['mark'] as Map<String, dynamic>),
  ms: (json['ms'] as num).toInt(),
  sha256: json['sha256'] as String,
  text: json['text'] as String,
  usable: json['usable'] as bool,
);

Map<String, dynamic> _$VoiceClipToJson(VoiceClip instance) => <String, dynamic>{
  'group': instance.group,
  'key': instance.key,
  'mark': instance.mark,
  'ms': instance.ms,
  'sha256': instance.sha256,
  'text': instance.text,
  'usable': instance.usable,
};

const _$VoiceClipGroupEnumMap = {
  VoiceClipGroup.valueBase: 'base',
  VoiceClipGroup.destinations: 'destinations',
  VoiceClipGroup.low: 'low',
  VoiceClipGroup.high: 'high',
};
