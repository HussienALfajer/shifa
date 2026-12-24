// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'screen_voice.dart';
import 'sound_state.dart';

part 'queue_today_voice.g.dart';

@JsonSerializable()
class QueueTodayVoice {
  const QueueTodayVoice({
    required this.enabled,
    required this.mutedByName,
    required this.mutedUntil,
    required this.window,
    required this.windowSound,
  });

  factory QueueTodayVoice.fromJson(Map<String, Object?> json) =>
      _$QueueTodayVoiceFromJson(json);

  final bool enabled;
  @JsonKey(includeIfNull: true)
  final String? mutedByName;
  @JsonKey(includeIfNull: true)
  final DateTime? mutedUntil;
  @JsonKey(includeIfNull: true)
  final ScreenVoice? window;
  final SoundState windowSound;

  Map<String, Object?> toJson() => _$QueueTodayVoiceToJson(this);
}
