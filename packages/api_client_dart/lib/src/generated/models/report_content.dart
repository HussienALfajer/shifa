// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'leave_span.dart';
import 'report_answer.dart';
import 'report_template.dart';

part 'report_content.g.dart';

@JsonSerializable()
class ReportContent {
  const ReportContent({
    required this.answers,
    required this.leave,
    required this.ownVisit,
    required this.template,
    required this.visitDay,
  });

  factory ReportContent.fromJson(Map<String, Object?> json) =>
      _$ReportContentFromJson(json);

  final List<ReportAnswer> answers;
  @JsonKey(includeIfNull: true)
  final LeaveSpan? leave;
  final bool ownVisit;
  final ReportTemplate template;
  @JsonKey(includeIfNull: true)
  final String? visitDay;

  Map<String, Object?> toJson() => _$ReportContentToJson(this);
}
