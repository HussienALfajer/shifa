// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'diagnosis.dart';
import 'prescription.dart';
import 'visit_planned_follow_up.dart';
import 'visit_section.dart';

part 'visit_plan.g.dart';

@JsonSerializable()
class VisitPlan {
  const VisitPlan({
    required this.applicationId,
    required this.diagnoses,
    required this.followUp,
    required this.plan,
    required this.prescription,
    required this.updatedAt,
    required this.version,
  });

  factory VisitPlan.fromJson(Map<String, Object?> json) =>
      _$VisitPlanFromJson(json);

  final String applicationId;
  final List<Diagnosis> diagnoses;
  @JsonKey(includeIfNull: true)
  final VisitPlannedFollowUp? followUp;
  final VisitSection plan;
  @JsonKey(includeIfNull: true)
  final Prescription? prescription;
  final DateTime updatedAt;
  final int version;

  Map<String, Object?> toJson() => _$VisitPlanToJson(this);
}
