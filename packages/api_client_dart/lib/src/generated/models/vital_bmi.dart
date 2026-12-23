// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bmi_category.dart';

part 'vital_bmi.g.dart';

@JsonSerializable()
class VitalBmi {
  const VitalBmi({
    required this.category,
    required this.formulaVersion,
    required this.value,
  });

  factory VitalBmi.fromJson(Map<String, Object?> json) =>
      _$VitalBmiFromJson(json);

  @JsonKey(includeIfNull: true)
  final BmiCategory? category;
  final int formulaVersion;
  final String value;

  Map<String, Object?> toJson() => _$VitalBmiToJson(this);
}
