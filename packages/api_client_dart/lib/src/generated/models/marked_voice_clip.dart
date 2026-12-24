// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_clip.dart';
import 'voice_pack_head.dart';

part 'marked_voice_clip.g.dart';

@JsonSerializable()
class MarkedVoiceClip {
  const MarkedVoiceClip({required this.clip, required this.pack});

  factory MarkedVoiceClip.fromJson(Map<String, Object?> json) =>
      _$MarkedVoiceClipFromJson(json);

  final VoiceClip clip;
  final VoicePackHead pack;

  Map<String, Object?> toJson() => _$MarkedVoiceClipToJson(this);
}
