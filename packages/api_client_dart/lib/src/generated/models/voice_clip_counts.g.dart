// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_clip_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceClipCounts _$VoiceClipCountsFromJson(Map<String, dynamic> json) =>
    VoiceClipCounts(
      all: (json['all'] as num).toInt(),
      right: (json['right'] as num).toInt(),
      waiting: (json['waiting'] as num).toInt(),
      wrong: (json['wrong'] as num).toInt(),
    );

Map<String, dynamic> _$VoiceClipCountsToJson(VoiceClipCounts instance) =>
    <String, dynamic>{
      'all': instance.all,
      'right': instance.right,
      'waiting': instance.waiting,
      'wrong': instance.wrong,
    };
