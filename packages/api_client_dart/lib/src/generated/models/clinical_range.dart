// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'age_band.dart';
import 'ranged_vital.dart';
import 'vital_range_source.dart';

part 'clinical_range.g.dart';

@JsonSerializable()
class ClinicalRange {
  const ClinicalRange({
    required this.band,
    required this.high,
    required this.low,
    required this.setByName,
    required this.setOn,
    required this.source,
    required this.vital,
  });

  factory ClinicalRange.fromJson(Map<String, Object?> json) =>
      _$ClinicalRangeFromJson(json);

  final AgeBand band;
  @JsonKey(includeIfNull: true)
  final String? high;
  @JsonKey(includeIfNull: true)
  final String? low;
  @JsonKey(includeIfNull: true)
  final String? setByName;
  @JsonKey(includeIfNull: true)
  final DateTime? setOn;
  final VitalRangeSource source;
  final RangedVital vital;

  Map<String, Object?> toJson() => _$ClinicalRangeToJson(this);
}
