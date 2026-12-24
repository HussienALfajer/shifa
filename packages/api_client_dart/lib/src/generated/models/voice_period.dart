// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'voice_period.g.dart';

@JsonSerializable()
class VoicePeriod {
  const VoicePeriod({
    required this.from,
    required this.to,
    required this.volume,
  });

  factory VoicePeriod.fromJson(Map<String, Object?> json) =>
      _$VoicePeriodFromJson(json);

  final String from;
  final String to;
  @JsonKey(includeIfNull: true)
  final int? volume;

  Map<String, Object?> toJson() => _$VoicePeriodToJson(this);
}
