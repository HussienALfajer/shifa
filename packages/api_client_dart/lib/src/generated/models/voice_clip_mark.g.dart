// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_clip_mark.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceClipMark _$VoiceClipMarkFromJson(Map<String, dynamic> json) =>
    VoiceClipMark(
      at: DateTime.parse(json['at'] as String),
      kept: json['kept'] as bool,
      reviewer: json['reviewer'] as String,
      verdict: $enumDecode(_$VoiceVerdictEnumMap, json['verdict']),
    );

Map<String, dynamic> _$VoiceClipMarkToJson(VoiceClipMark instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'kept': instance.kept,
      'reviewer': instance.reviewer,
      'verdict': instance.verdict,
    };

const _$VoiceVerdictEnumMap = {
  VoiceVerdict.right: 'right',
  VoiceVerdict.wrong: 'wrong',
};
