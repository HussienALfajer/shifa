// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_clip_group.dart';
import 'voice_clip_mark.dart';

part 'voice_clip.g.dart';

@JsonSerializable()
class VoiceClip {
  const VoiceClip({
    required this.group,
    required this.key,
    required this.mark,
    required this.ms,
    required this.sha256,
    required this.text,
    required this.usable,
  });

  factory VoiceClip.fromJson(Map<String, Object?> json) =>
      _$VoiceClipFromJson(json);

  final VoiceClipGroup group;
  final String key;
  @JsonKey(includeIfNull: true)
  final VoiceClipMark? mark;
  final int ms;
  final String sha256;
  final String text;
  final bool usable;

  Map<String, Object?> toJson() => _$VoiceClipToJson(this);
}
