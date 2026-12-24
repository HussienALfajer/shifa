// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_export_size.dart';

part 'clinic_export_estimate.g.dart';

@JsonSerializable()
class ClinicExportEstimate {
  const ClinicExportEstimate({
    required this.withFiles,
    required this.withoutFiles,
  });

  factory ClinicExportEstimate.fromJson(Map<String, Object?> json) =>
      _$ClinicExportEstimateFromJson(json);

  final ClinicExportSize withFiles;
  final ClinicExportSize withoutFiles;

  Map<String, Object?> toJson() => _$ClinicExportEstimateToJson(this);
}
