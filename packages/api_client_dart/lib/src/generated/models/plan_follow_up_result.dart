// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'visit_planned_follow_up.dart';

part 'plan_follow_up_result.g.dart';

@JsonSerializable()
class PlanFollowUpResult {
  const PlanFollowUpResult({required this.plannedFollowUp});

  factory PlanFollowUpResult.fromJson(Map<String, Object?> json) =>
      _$PlanFollowUpResultFromJson(json);

  @JsonKey(includeIfNull: true)
  final VisitPlannedFollowUp? plannedFollowUp;

  Map<String, Object?> toJson() => _$PlanFollowUpResultToJson(this);
}
