// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_clip_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceClipList _$VoiceClipListFromJson(Map<String, dynamic> json) =>
    VoiceClipList(
      counts: VoiceClipCounts.fromJson(json['counts'] as Map<String, dynamic>),
      items: (json['items'] as List<dynamic>)
          .map((e) => VoiceClip.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: json['nextCursor'] as String?,
    );

Map<String, dynamic> _$VoiceClipListToJson(VoiceClipList instance) =>
    <String, dynamic>{
      'counts': instance.counts,
      'items': instance.items,
      'nextCursor': instance.nextCursor,
    };
