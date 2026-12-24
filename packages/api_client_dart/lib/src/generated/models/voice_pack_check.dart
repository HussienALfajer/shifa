// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_clip_problem.dart';

part 'voice_pack_check.g.dart';

@JsonSerializable()
class VoicePackCheck {
  const VoicePackCheck({required this.key, required this.problem});

  factory VoicePackCheck.fromJson(Map<String, Object?> json) =>
      _$VoicePackCheckFromJson(json);

  final String key;
  final VoiceClipProblem problem;

  Map<String, Object?> toJson() => _$VoicePackCheckToJson(this);
}
