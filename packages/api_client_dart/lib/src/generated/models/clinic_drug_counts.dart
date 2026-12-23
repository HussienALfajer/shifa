// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinic_drug_counts.g.dart';

@JsonSerializable()
class ClinicDrugCounts {
  const ClinicDrugCounts({required this.active, required this.archived});

  factory ClinicDrugCounts.fromJson(Map<String, Object?> json) =>
      _$ClinicDrugCountsFromJson(json);

  final int active;
  final int archived;

  Map<String, Object?> toJson() => _$ClinicDrugCountsToJson(this);
}
