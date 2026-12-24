// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_now_source.dart';

part 'voice_now.g.dart';

@JsonSerializable()
class VoiceNow {
  const VoiceNow({
    required this.source,
    required this.until,
    required this.volume,
  });

  factory VoiceNow.fromJson(Map<String, Object?> json) =>
      _$VoiceNowFromJson(json);

  final VoiceNowSource source;
  @JsonKey(includeIfNull: true)
  final DateTime? until;
  @JsonKey(includeIfNull: true)
  final int? volume;

  Map<String, Object?> toJson() => _$VoiceNowToJson(this);
}
