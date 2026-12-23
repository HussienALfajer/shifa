// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'vital_values_input.g.dart';

@JsonSerializable()
class VitalValuesInput {
  const VitalValuesInput({
    this.diastolic,
    this.height,
    this.pulse,
    this.spo2,
    this.systolic,
    this.temperature,
    this.weight,
  });

  factory VitalValuesInput.fromJson(Map<String, Object?> json) =>
      _$VitalValuesInputFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? diastolic;
  @JsonKey(includeIfNull: false)
  final String? height;
  @JsonKey(includeIfNull: false)
  final String? pulse;
  @JsonKey(includeIfNull: false)
  final String? spo2;
  @JsonKey(includeIfNull: false)
  final String? systolic;
  @JsonKey(includeIfNull: false)
  final String? temperature;
  @JsonKey(includeIfNull: false)
  final String? weight;

  Map<String, Object?> toJson() => _$VitalValuesInputToJson(this);
}
