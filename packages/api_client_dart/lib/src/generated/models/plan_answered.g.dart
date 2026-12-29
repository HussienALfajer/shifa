// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_answered.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanAnswered _$PlanAnsweredFromJson(Map<String, dynamic> json) => PlanAnswered(
  desk: json['desk'] == null
      ? null
      : DeskPlan.fromJson(json['desk'] as Map<String, dynamic>),
  plan: json['plan'] == null
      ? null
      : DentalPlan.fromJson(json['plan'] as Map<String, dynamic>),
);

Map<String, dynamic> _$PlanAnsweredToJson(PlanAnswered instance) =>
    <String, dynamic>{'desk': instance.desk, 'plan': instance.plan};
