// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_clip.dart';
import 'voice_clip_counts.dart';

part 'voice_clip_list.g.dart';

@JsonSerializable()
class VoiceClipList {
  const VoiceClipList({
    required this.counts,
    required this.items,
    required this.nextCursor,
  });

  factory VoiceClipList.fromJson(Map<String, Object?> json) =>
      _$VoiceClipListFromJson(json);

  final VoiceClipCounts counts;
  final List<VoiceClip> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;

  Map<String, Object?> toJson() => _$VoiceClipListToJson(this);
}
