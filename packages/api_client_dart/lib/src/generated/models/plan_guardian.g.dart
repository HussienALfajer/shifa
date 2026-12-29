// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_guardian.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanGuardian _$PlanGuardianFromJson(Map<String, dynamic> json) => PlanGuardian(
  name: json['name'] as String,
  relation: $enumDecode(_$GuardianRelationEnumMap, json['relation']),
);

Map<String, dynamic> _$PlanGuardianToJson(PlanGuardian instance) =>
    <String, dynamic>{'name': instance.name, 'relation': instance.relation};

const _$GuardianRelationEnumMap = {
  GuardianRelation.father: 'father',
  GuardianRelation.mother: 'mother',
  GuardianRelation.guardian: 'guardian',
};
