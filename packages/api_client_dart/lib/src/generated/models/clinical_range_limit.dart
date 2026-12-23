// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'ranged_vital.dart';

part 'clinical_range_limit.g.dart';

@JsonSerializable()
class ClinicalRangeLimit {
  const ClinicalRangeLimit({
    required this.max,
    required this.min,
    required this.scale,
    required this.vital,
  });

  factory ClinicalRangeLimit.fromJson(Map<String, Object?> json) =>
      _$ClinicalRangeLimitFromJson(json);

  final String max;
  final String min;
  final int scale;
  final RangedVital vital;

  Map<String, Object?> toJson() => _$ClinicalRangeLimitToJson(this);
}
