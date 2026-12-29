// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_guardian_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanGuardianInput _$PlanGuardianInputFromJson(Map<String, dynamic> json) =>
    PlanGuardianInput(
      name: json['name'] as String,
      relation: $enumDecode(_$GuardianRelationEnumMap, json['relation']),
    );

Map<String, dynamic> _$PlanGuardianInputToJson(PlanGuardianInput instance) =>
    <String, dynamic>{'name': instance.name, 'relation': instance.relation};

const _$GuardianRelationEnumMap = {
  GuardianRelation.father: 'father',
  GuardianRelation.mother: 'mother',
  GuardianRelation.guardian: 'guardian',
};
