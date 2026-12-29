// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_answer.dart';

part 'plan_item_answer.g.dart';

@JsonSerializable()
class PlanItemAnswer {
  const PlanItemAnswer({required this.answer, required this.id});

  factory PlanItemAnswer.fromJson(Map<String, Object?> json) =>
      _$PlanItemAnswerFromJson(json);

  final PlanAnswer answer;
  final String id;

  Map<String, Object?> toJson() => _$PlanItemAnswerToJson(this);
}
