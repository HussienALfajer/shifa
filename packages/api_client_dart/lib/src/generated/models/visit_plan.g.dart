// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitPlan _$VisitPlanFromJson(Map<String, dynamic> json) => VisitPlan(
  applicationId: json['applicationId'] as String,
  diagnoses: (json['diagnoses'] as List<dynamic>)
      .map((e) => Diagnosis.fromJson(e as Map<String, dynamic>))
      .toList(),
  followUp: json['followUp'] == null
      ? null
      : VisitPlannedFollowUp.fromJson(json['followUp'] as Map<String, dynamic>),
  plan: VisitSection.fromJson(json['plan'] as Map<String, dynamic>),
  prescription: json['prescription'] == null
      ? null
      : Prescription.fromJson(json['prescription'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$VisitPlanToJson(VisitPlan instance) => <String, dynamic>{
  'applicationId': instance.applicationId,
  'diagnoses': instance.diagnoses,
  'followUp': instance.followUp,
  'plan': instance.plan,
  'prescription': instance.prescription,
  'updatedAt': instance.updatedAt.toIso8601String(),
  'version': instance.version,
};
