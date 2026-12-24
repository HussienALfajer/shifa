// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'archive_password.dart';

part 'clinic_export_start.g.dart';

@JsonSerializable()
class ClinicExportStart {
  const ClinicExportStart({
    required this.archivePassword,
    required this.code,
    required this.commandId,
    required this.password,
    required this.withFiles,
  });

  factory ClinicExportStart.fromJson(Map<String, Object?> json) =>
      _$ClinicExportStartFromJson(json);

  final ArchivePassword archivePassword;
  final String code;
  final String commandId;
  final String password;
  final bool withFiles;

  Map<String, Object?> toJson() => _$ClinicExportStartToJson(this);
}
