// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sound_state.dart';

part 'voice_screen.g.dart';

@JsonSerializable()
class VoiceScreen {
  const VoiceScreen({
    required this.correction,
    required this.name,
    required this.screenId,
    required this.sound,
    required this.speaks,
  });

  factory VoiceScreen.fromJson(Map<String, Object?> json) =>
      _$VoiceScreenFromJson(json);

  final int correction;
  @JsonKey(includeIfNull: true)
  final String? name;
  @JsonKey(includeIfNull: true)
  final String? screenId;
  final SoundState sound;
  final bool speaks;

  Map<String, Object?> toJson() => _$VoiceScreenToJson(this);
}
