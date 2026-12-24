// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_pack_progress.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoicePackProgress _$VoicePackProgressFromJson(Map<String, dynamic> json) =>
    VoicePackProgress(
      approved: (json['approved'] as num).toInt(),
      group: $enumDecode(_$VoiceClipGroupEnumMap, json['group']),
      total: (json['total'] as num).toInt(),
      wrong: (json['wrong'] as num).toInt(),
    );

Map<String, dynamic> _$VoicePackProgressToJson(VoicePackProgress instance) =>
    <String, dynamic>{
      'approved': instance.approved,
      'group': instance.group,
      'total': instance.total,
      'wrong': instance.wrong,
    };

const _$VoiceClipGroupEnumMap = {
  VoiceClipGroup.valueBase: 'base',
  VoiceClipGroup.destinations: 'destinations',
  VoiceClipGroup.low: 'low',
  VoiceClipGroup.high: 'high',
};
