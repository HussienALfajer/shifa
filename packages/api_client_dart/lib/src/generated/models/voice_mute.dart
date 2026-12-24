// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'voice_mute.g.dart';

@JsonSerializable()
class VoiceMute {
  const VoiceMute({required this.mutedByName, required this.mutedUntil});

  factory VoiceMute.fromJson(Map<String, Object?> json) =>
      _$VoiceMuteFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? mutedByName;
  @JsonKey(includeIfNull: true)
  final DateTime? mutedUntil;

  Map<String, Object?> toJson() => _$VoiceMuteToJson(this);
}
