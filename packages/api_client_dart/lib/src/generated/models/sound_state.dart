// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sound_state_name.dart';

part 'sound_state.g.dart';

@JsonSerializable()
class SoundState {
  const SoundState({
    required this.packVersion,
    required this.percent,
    required this.silentSince,
    required this.state,
    required this.until,
  });

  factory SoundState.fromJson(Map<String, Object?> json) =>
      _$SoundStateFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? packVersion;
  @JsonKey(includeIfNull: true)
  final int? percent;
  @JsonKey(includeIfNull: true)
  final DateTime? silentSince;
  final SoundStateName state;
  @JsonKey(includeIfNull: true)
  final DateTime? until;

  Map<String, Object?> toJson() => _$SoundStateToJson(this);
}
