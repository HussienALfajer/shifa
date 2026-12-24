// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_answer.g.dart';

@JsonSerializable()
class ReportAnswer {
  const ReportAnswer({required this.linkId, required this.text});

  factory ReportAnswer.fromJson(Map<String, Object?> json) =>
      _$ReportAnswerFromJson(json);

  final String linkId;
  final String text;

  Map<String, Object?> toJson() => _$ReportAnswerToJson(this);
}
