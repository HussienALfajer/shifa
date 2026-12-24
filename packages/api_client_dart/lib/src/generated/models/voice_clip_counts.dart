// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'voice_clip_counts.g.dart';

@JsonSerializable()
class VoiceClipCounts {
  const VoiceClipCounts({
    required this.all,
    required this.right,
    required this.waiting,
    required this.wrong,
  });

  factory VoiceClipCounts.fromJson(Map<String, Object?> json) =>
      _$VoiceClipCountsFromJson(json);

  final int all;
  final int right;
  final int waiting;
  final int wrong;

  Map<String, Object?> toJson() => _$VoiceClipCountsToJson(this);
}
