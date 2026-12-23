// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinical_age.g.dart';

@JsonSerializable()
class ClinicalAge {
  const ClinicalAge({
    required this.estimated,
    required this.months,
    required this.years,
  });

  factory ClinicalAge.fromJson(Map<String, Object?> json) =>
      _$ClinicalAgeFromJson(json);

  final bool estimated;
  @JsonKey(includeIfNull: true)
  final int? months;
  final int years;

  Map<String, Object?> toJson() => _$ClinicalAgeToJson(this);
}
