// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_clip_group.dart';

part 'voice_pack_progress.g.dart';

@JsonSerializable()
class VoicePackProgress {
  const VoicePackProgress({
    required this.approved,
    required this.group,
    required this.total,
    required this.wrong,
  });

  factory VoicePackProgress.fromJson(Map<String, Object?> json) =>
      _$VoicePackProgressFromJson(json);

  final int approved;
  final VoiceClipGroup group;
  final int total;
  final int wrong;

  Map<String, Object?> toJson() => _$VoicePackProgressToJson(this);
}
