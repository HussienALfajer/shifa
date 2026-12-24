// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinic_export_size.g.dart';

@JsonSerializable()
class ClinicExportSize {
  const ClinicExportSize({required this.bytes, required this.parts});

  factory ClinicExportSize.fromJson(Map<String, Object?> json) =>
      _$ClinicExportSizeFromJson(json);

  final int bytes;
  final int parts;

  Map<String, Object?> toJson() => _$ClinicExportSizeToJson(this);
}
