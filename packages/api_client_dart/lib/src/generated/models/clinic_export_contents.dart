// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinic_export_contents.g.dart';

@JsonSerializable()
class ClinicExportContents {
  const ClinicExportContents({required this.clinical, required this.hasFiles});

  factory ClinicExportContents.fromJson(Map<String, Object?> json) =>
      _$ClinicExportContentsFromJson(json);

  final bool clinical;
  final bool hasFiles;

  Map<String, Object?> toJson() => _$ClinicExportContentsToJson(this);
}
