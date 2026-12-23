// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose_frequency_kind.dart';

part 'dose_frequency.g.dart';

@JsonSerializable()
class DoseFrequency {
  const DoseFrequency({required this.kind, required this.value});

  factory DoseFrequency.fromJson(Map<String, Object?> json) =>
      _$DoseFrequencyFromJson(json);

  final DoseFrequencyKind kind;
  @JsonKey(includeIfNull: true)
  final int? value;

  Map<String, Object?> toJson() => _$DoseFrequencyToJson(this);
}
