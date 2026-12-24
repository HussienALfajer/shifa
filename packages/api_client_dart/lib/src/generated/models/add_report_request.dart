// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_kind.dart';

part 'add_report_request.g.dart';

@JsonSerializable()
class AddReportRequest {
  const AddReportRequest({
    required this.commandId,
    required this.kind,
    this.replacesDocumentId,
    this.visitId,
  });

  factory AddReportRequest.fromJson(Map<String, Object?> json) =>
      _$AddReportRequestFromJson(json);

  final String commandId;
  final ReportKind kind;
  @JsonKey(includeIfNull: false)
  final String? replacesDocumentId;
  @JsonKey(includeIfNull: false)
  final String? visitId;

  Map<String, Object?> toJson() => _$AddReportRequestToJson(this);
}
