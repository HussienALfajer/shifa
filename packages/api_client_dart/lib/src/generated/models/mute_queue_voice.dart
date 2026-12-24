// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'mute_queue_voice.g.dart';

@JsonSerializable()
class MuteQueueVoice {
  const MuteQueueVoice({
    required this.branchId,
    this.minutes,
    this.off,
    this.restOfDay,
  });

  factory MuteQueueVoice.fromJson(Map<String, Object?> json) =>
      _$MuteQueueVoiceFromJson(json);

  final String branchId;
  @JsonKey(includeIfNull: false)
  final int? minutes;
  @JsonKey(includeIfNull: false)
  final bool? off;
  @JsonKey(includeIfNull: false)
  final bool? restOfDay;

  Map<String, Object?> toJson() => _$MuteQueueVoiceToJson(this);
}
