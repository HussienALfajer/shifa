// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_plans.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskPlans _$DeskPlansFromJson(Map<String, dynamic> json) => DeskPlans(
  plans: (json['plans'] as List<dynamic>)
      .map((e) => DeskPlan.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$DeskPlansToJson(DeskPlans instance) => <String, dynamic>{
  'plans': instance.plans,
};
