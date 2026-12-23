// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'vital_values.g.dart';

@JsonSerializable()
class VitalValues {
  const VitalValues({
    required this.diastolic,
    required this.height,
    required this.pulse,
    required this.spo2,
    required this.systolic,
    required this.temperature,
    required this.weight,
  });

  factory VitalValues.fromJson(Map<String, Object?> json) =>
      _$VitalValuesFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? diastolic;
  @JsonKey(includeIfNull: true)
  final String? height;
  @JsonKey(includeIfNull: true)
  final String? pulse;
  @JsonKey(includeIfNull: true)
  final String? spo2;
  @JsonKey(includeIfNull: true)
  final String? systolic;
  @JsonKey(includeIfNull: true)
  final String? temperature;
  @JsonKey(includeIfNull: true)
  final String? weight;

  Map<String, Object?> toJson() => _$VitalValuesToJson(this);
}
