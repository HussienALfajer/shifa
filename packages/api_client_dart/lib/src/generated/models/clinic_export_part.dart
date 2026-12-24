// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinic_export_part.g.dart';

@JsonSerializable()
class ClinicExportPart {
  const ClinicExportPart({
    required this.bytes,
    required this.downloadedAt,
    required this.n,
    required this.name,
    required this.sha256,
  });

  factory ClinicExportPart.fromJson(Map<String, Object?> json) =>
      _$ClinicExportPartFromJson(json);

  final int bytes;
  @JsonKey(includeIfNull: true)
  final DateTime? downloadedAt;
  final int n;
  final String name;
  final String sha256;

  Map<String, Object?> toJson() => _$ClinicExportPartToJson(this);
}
