// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_export_contents.dart';
import 'clinic_export_estimate.dart';
import 'export_job.dart';

part 'clinic_export_page.g.dart';

@JsonSerializable()
class ClinicExportPage {
  const ClinicExportPage({
    required this.contents,
    required this.current,
    required this.estimate,
    required this.log,
    required this.nextAllowedAt,
  });

  factory ClinicExportPage.fromJson(Map<String, Object?> json) =>
      _$ClinicExportPageFromJson(json);

  final ClinicExportContents contents;
  @JsonKey(includeIfNull: true)
  final ExportJob? current;
  final ClinicExportEstimate estimate;
  final List<ExportJob> log;
  @JsonKey(includeIfNull: true)
  final DateTime? nextAllowedAt;

  Map<String, Object?> toJson() => _$ClinicExportPageToJson(this);
}
