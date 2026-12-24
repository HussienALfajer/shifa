// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_follow_up_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanFollowUpResult _$PlanFollowUpResultFromJson(Map<String, dynamic> json) =>
    PlanFollowUpResult(
      plannedFollowUp: json['plannedFollowUp'] == null
          ? null
          : VisitPlannedFollowUp.fromJson(
              json['plannedFollowUp'] as Map<String, dynamic>,
            ),
    );

Map<String, dynamic> _$PlanFollowUpResultToJson(PlanFollowUpResult instance) =>
    <String, dynamic>{'plannedFollowUp': instance.plannedFollowUp};
