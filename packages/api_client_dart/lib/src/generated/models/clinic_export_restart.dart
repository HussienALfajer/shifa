// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'archive_password.dart';

part 'clinic_export_restart.g.dart';

@JsonSerializable()
class ClinicExportRestart {
  const ClinicExportRestart({required this.archivePassword});

  factory ClinicExportRestart.fromJson(Map<String, Object?> json) =>
      _$ClinicExportRestartFromJson(json);

  final ArchivePassword archivePassword;

  Map<String, Object?> toJson() => _$ClinicExportRestartToJson(this);
}
