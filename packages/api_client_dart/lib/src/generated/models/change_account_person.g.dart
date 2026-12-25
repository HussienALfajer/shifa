// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_account_person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeAccountPerson _$ChangeAccountPersonFromJson(Map<String, dynamic> json) =>
    ChangeAccountPerson(
      birthDate: json['birthDate'] as String,
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      name: NewPersonName.fromJson(json['name'] as Map<String, dynamic>),
      relation: $enumDecode(_$FamilyRelationEnumMap, json['relation']),
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$ChangeAccountPersonToJson(
  ChangeAccountPerson instance,
) => <String, dynamic>{
  'birthDate': instance.birthDate,
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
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
