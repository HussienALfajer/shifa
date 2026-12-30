// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_answer_input.dart';

part 'answer_paper_request.g.dart';

@JsonSerializable()
class AnswerPaperRequest {
  const AnswerPaperRequest({
    required this.answersVersion,
    required this.commandId,
    required this.items,
    required this.lockProven,
    required this.offerNumber,
  });

  factory AnswerPaperRequest.fromJson(Map<String, Object?> json) =>
      _$AnswerPaperRequestFromJson(json);

  final int answersVersion;
  final String commandId;
  final List<PlanAnswerInput> items;
  @JsonKey(includeIfNull: true)
  final bool? lockProven;
  final String offerNumber;

  Map<String, Object?> toJson() => _$AnswerPaperRequestToJson(this);
}
