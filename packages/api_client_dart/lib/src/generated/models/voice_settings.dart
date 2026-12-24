// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_action.dart';
import 'voice_period.dart';
import 'voice_room.dart';
import 'voice_screen.dart';

part 'voice_settings.g.dart';

@JsonSerializable()
class VoiceSettings {
  const VoiceSettings({
    required this.allowed,
    required this.enabled,
    required this.periods,
    required this.rooms,
    required this.screens,
    required this.times,
    required this.updatedAt,
    required this.volume,
  });

  factory VoiceSettings.fromJson(Map<String, Object?> json) =>
      _$VoiceSettingsFromJson(json);

  final List<VoiceAction> allowed;
  final bool enabled;
  final List<VoicePeriod> periods;
  final List<VoiceRoom> rooms;
  final List<VoiceScreen> screens;
  final int times;
  @JsonKey(includeIfNull: true)
  final DateTime? updatedAt;
  final int volume;

  Map<String, Object?> toJson() => _$VoiceSettingsToJson(this);
}
