// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_answer_input.g.dart';

@JsonSerializable()
class ReportAnswerInput {
  const ReportAnswerInput({required this.linkId, required this.text});

  factory ReportAnswerInput.fromJson(Map<String, Object?> json) =>
      _$ReportAnswerInputFromJson(json);

  final String linkId;
  final String text;

  Map<String, Object?> toJson() => _$ReportAnswerInputToJson(this);
}
