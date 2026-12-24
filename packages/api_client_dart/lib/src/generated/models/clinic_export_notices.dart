// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_export_notice.dart';

part 'clinic_export_notices.g.dart';

@JsonSerializable()
class ClinicExportNotices {
  const ClinicExportNotices({required this.items});

  factory ClinicExportNotices.fromJson(Map<String, Object?> json) =>
      _$ClinicExportNoticesFromJson(json);

  final List<ClinicExportNotice> items;

  Map<String, Object?> toJson() => _$ClinicExportNoticesToJson(this);
}
