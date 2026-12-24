// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_export_person.dart';

part 'clinic_export_notice.g.dart';

@JsonSerializable()
class ClinicExportNotice {
  const ClinicExportNotice({
    required this.exportId,
    required this.startedAt,
    required this.startedBy,
  });

  factory ClinicExportNotice.fromJson(Map<String, Object?> json) =>
      _$ClinicExportNoticeFromJson(json);

  final String exportId;
  final DateTime startedAt;
  final ClinicExportPerson startedBy;

  Map<String, Object?> toJson() => _$ClinicExportNoticeToJson(this);
}
