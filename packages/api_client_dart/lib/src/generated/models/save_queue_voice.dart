// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'save_voice_room.dart';
import 'save_voice_screen.dart';
import 'voice_period.dart';

part 'save_queue_voice.g.dart';

@JsonSerializable()
class SaveQueueVoice {
  const SaveQueueVoice({
    required this.branchId,
    required this.enabled,
    required this.expectedUpdatedAt,
    required this.periods,
    required this.rooms,
    required this.screens,
    required this.times,
    required this.volume,
  });

  factory SaveQueueVoice.fromJson(Map<String, Object?> json) =>
      _$SaveQueueVoiceFromJson(json);

  final String branchId;
  final bool enabled;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedUpdatedAt;
  final List<VoicePeriod> periods;
  final List<SaveVoiceRoom> rooms;
  final List<SaveVoiceScreen> screens;
  final int times;
  final int volume;

  Map<String, Object?> toJson() => _$SaveQueueVoiceToJson(this);
}
