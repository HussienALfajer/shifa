// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dental_plan.dart';
import 'desk_plan.dart';

part 'plan_answered.g.dart';

@JsonSerializable()
class PlanAnswered {
  const PlanAnswered({required this.desk, required this.plan});

  factory PlanAnswered.fromJson(Map<String, Object?> json) =>
      _$PlanAnsweredFromJson(json);

  @JsonKey(includeIfNull: true)
  final DeskPlan? desk;
  @JsonKey(includeIfNull: true)
  final DentalPlan? plan;

  Map<String, Object?> toJson() => _$PlanAnsweredToJson(this);
}
