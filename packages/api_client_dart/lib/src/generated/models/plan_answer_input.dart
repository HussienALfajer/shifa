// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_answer.dart';

part 'plan_answer_input.g.dart';

@JsonSerializable()
class PlanAnswerInput {
  const PlanAnswerInput({required this.answer, required this.id});

  factory PlanAnswerInput.fromJson(Map<String, Object?> json) =>
      _$PlanAnswerInputFromJson(json);

  final PlanAnswer answer;
  final String id;

  Map<String, Object?> toJson() => _$PlanAnswerInputToJson(this);
}
