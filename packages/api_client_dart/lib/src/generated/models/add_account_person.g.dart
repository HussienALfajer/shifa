// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_account_person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddAccountPerson _$AddAccountPersonFromJson(Map<String, dynamic> json) =>
    AddAccountPerson(
      birthDate: json['birthDate'] as String,
      commandId: json['commandId'] as String,
      name: NewPersonName.fromJson(json['name'] as Map<String, dynamic>),
      relation: $enumDecode(_$FamilyRelationEnumMap, json['relation']),
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$AddAccountPersonToJson(AddAccountPerson instance) =>
    <String, dynamic>{
      'birthDate': instance.birthDate,
      'commandId': instance.commandId,
      'name': instance.name,
      'relation': instance.relation,
      'sex': instance.sex,
    };

const _$FamilyRelationEnumMap = {
  FamilyRelation.child: 'child',
  FamilyRelation.parent: 'parent',
  FamilyRelation.spouse: 'spouse',
  FamilyRelation.sibling: 'sibling',
  FamilyRelation.other: 'other',
};

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
