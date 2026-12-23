// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose_duration_unit.dart';

part 'dose_duration.g.dart';

@JsonSerializable()
class DoseDuration {
  const DoseDuration({required this.count, required this.unit});

  factory DoseDuration.fromJson(Map<String, Object?> json) =>
      _$DoseDurationFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? count;
  final DoseDurationUnit unit;

  Map<String, Object?> toJson() => _$DoseDurationToJson(this);
}
