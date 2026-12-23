// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'age_band.dart';
import 'ranged_vital.dart';

part 'clinical_range_input.g.dart';

@JsonSerializable()
class ClinicalRangeInput {
  const ClinicalRangeInput({
    required this.band,
    required this.high,
    required this.low,
    required this.vital,
  });

  factory ClinicalRangeInput.fromJson(Map<String, Object?> json) =>
      _$ClinicalRangeInputFromJson(json);

  final AgeBand band;
  @JsonKey(includeIfNull: true)
  final String? high;
  @JsonKey(includeIfNull: true)
  final String? low;
  final RangedVital vital;

  Map<String, Object?> toJson() => _$ClinicalRangeInputToJson(this);
}
