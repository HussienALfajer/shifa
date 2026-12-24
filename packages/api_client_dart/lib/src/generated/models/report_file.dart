// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_file_format.dart';
import 'report_file_state.dart';
import 'report_filters.dart';
import 'report_key.dart';

part 'report_file.g.dart';

@JsonSerializable()
class ReportFile {
  const ReportFile({
    required this.bytes,
    required this.createdAt,
    required this.expiresAt,
    required this.filters,
    required this.format,
    required this.id,
    required this.reportKey,
    required this.rows,
    required this.state,
  });

  factory ReportFile.fromJson(Map<String, Object?> json) =>
      _$ReportFileFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? bytes;
  final DateTime createdAt;
  @JsonKey(includeIfNull: true)
  final DateTime? expiresAt;
  final ReportFilters filters;
  final ReportFileFormat format;
  final String id;
  final ReportKey reportKey;
  final int rows;
  final ReportFileState state;

  Map<String, Object?> toJson() => _$ReportFileToJson(this);
}
