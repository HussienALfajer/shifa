// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_dentist.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanDentist _$PlanDentistFromJson(Map<String, dynamic> json) => PlanDentist(
  active: json['active'] as bool,
  id: json['id'] as String,
  name: json['name'] as String,
);

Map<String, dynamic> _$PlanDentistToJson(PlanDentist instance) =>
    <String, dynamic>{
      'active': instance.active,
      'id': instance.id,
      'name': instance.name,
    };
