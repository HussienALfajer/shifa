// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'desk_plan.dart';

part 'desk_plans.g.dart';

@JsonSerializable()
class DeskPlans {
  const DeskPlans({required this.plans});

  factory DeskPlans.fromJson(Map<String, Object?> json) =>
      _$DeskPlansFromJson(json);

  final List<DeskPlan> plans;

  Map<String, Object?> toJson() => _$DeskPlansToJson(this);
}
