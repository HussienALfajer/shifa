// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_period.dart';

part 'screen_voice.g.dart';

@JsonSerializable()
class ScreenVoice {
  const ScreenVoice({
    required this.mutedUntil,
    required this.packVersion,
    required this.periods,
    required this.speaks,
    required this.times,
    required this.volume,
  });

  factory ScreenVoice.fromJson(Map<String, Object?> json) =>
      _$ScreenVoiceFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? mutedUntil;
  final String packVersion;
  final List<VoicePeriod> periods;
  final bool speaks;
  final int times;
  final int volume;

  Map<String, Object?> toJson() => _$ScreenVoiceToJson(this);
}
