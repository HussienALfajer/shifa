// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_answer_input.dart';

part 'save_report_request.g.dart';

@JsonSerializable()
class SaveReportRequest {
  const SaveReportRequest({required this.answers, required this.expectVersion});

  factory SaveReportRequest.fromJson(Map<String, Object?> json) =>
      _$SaveReportRequestFromJson(json);

  final List<ReportAnswerInput> answers;
  final int expectVersion;

  Map<String, Object?> toJson() => _$SaveReportRequestToJson(this);
}
