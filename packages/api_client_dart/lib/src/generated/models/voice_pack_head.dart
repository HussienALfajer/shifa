// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_pack_action.dart';
import 'voice_pack_check.dart';
import 'voice_pack_progress.dart';
import 'voice_pack_state.dart';

part 'voice_pack_head.g.dart';

@JsonSerializable()
class VoicePackHead {
  const VoicePackHead({
    required this.allowed,
    required this.bytes,
    required this.checks,
    required this.clipCount,
    required this.id,
    required this.progress,
    required this.publishedAt,
    required this.screens,
    required this.state,
    required this.updatedAt,
    required this.uploadedAt,
    required this.uploadedBy,
    required this.version,
  });

  factory VoicePackHead.fromJson(Map<String, Object?> json) =>
      _$VoicePackHeadFromJson(json);

  final List<VoicePackAction> allowed;
  final int bytes;
  final List<VoicePackCheck> checks;
  final int clipCount;
  final String id;
  final List<VoicePackProgress> progress;
  @JsonKey(includeIfNull: true)
  final DateTime? publishedAt;
  final int screens;
  final VoicePackState state;
  final DateTime updatedAt;
  final DateTime uploadedAt;
  final String uploadedBy;
  final String version;

  Map<String, Object?> toJson() => _$VoicePackHeadToJson(this);
}
