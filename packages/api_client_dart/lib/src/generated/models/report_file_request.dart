// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_file_format.dart';
import 'report_key.dart';
import 'report_query.dart';

part 'report_file_request.g.dart';

@JsonSerializable()
class ReportFileRequest {
  const ReportFileRequest({
    required this.commandId,
    required this.filters,
    required this.format,
    required this.reportKey,
  });

  factory ReportFileRequest.fromJson(Map<String, Object?> json) =>
      _$ReportFileRequestFromJson(json);

  final String commandId;
  final ReportQuery filters;
  final ReportFileFormat format;
  final ReportKey reportKey;

  Map<String, Object?> toJson() => _$ReportFileRequestToJson(this);
}
