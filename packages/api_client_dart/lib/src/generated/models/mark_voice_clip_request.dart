// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_verdict.dart';

part 'mark_voice_clip_request.g.dart';

@JsonSerializable()
class MarkVoiceClipRequest {
  const MarkVoiceClipRequest({
    required this.playedToEnd,
    required this.reviewer,
    required this.sha256,
    required this.verdict,
  });

  factory MarkVoiceClipRequest.fromJson(Map<String, Object?> json) =>
      _$MarkVoiceClipRequestFromJson(json);

  final bool playedToEnd;
  final String reviewer;
  final String sha256;
  final VoiceVerdict verdict;

  Map<String, Object?> toJson() => _$MarkVoiceClipRequestToJson(this);
}
