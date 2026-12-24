// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_verdict.dart';

part 'voice_clip_mark.g.dart';

@JsonSerializable()
class VoiceClipMark {
  const VoiceClipMark({
    required this.at,
    required this.kept,
    required this.reviewer,
    required this.verdict,
  });

  factory VoiceClipMark.fromJson(Map<String, Object?> json) =>
      _$VoiceClipMarkFromJson(json);

  final DateTime at;
  final bool kept;
  final String reviewer;
  final VoiceVerdict verdict;

  Map<String, Object?> toJson() => _$VoiceClipMarkToJson(this);
}
