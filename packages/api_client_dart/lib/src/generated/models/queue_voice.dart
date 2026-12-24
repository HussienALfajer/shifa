// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_now.dart';
import 'voice_pack_in_use.dart';
import 'voice_phrase.dart';
import 'voice_settings.dart';

part 'queue_voice.g.dart';

@JsonSerializable()
class QueueVoice {
  const QueueVoice({
    required this.now,
    required this.pack,
    required this.phrases,
    required this.settings,
  });

  factory QueueVoice.fromJson(Map<String, Object?> json) =>
      _$QueueVoiceFromJson(json);

  final VoiceNow now;
  @JsonKey(includeIfNull: true)
  final VoicePackInUse? pack;
  final List<VoicePhrase> phrases;
  final VoiceSettings settings;

  Map<String, Object?> toJson() => _$QueueVoiceToJson(this);
}
