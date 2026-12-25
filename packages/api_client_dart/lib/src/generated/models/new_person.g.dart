// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewPerson _$NewPersonFromJson(Map<String, dynamic> json) => NewPerson(
  name: NewPersonName.fromJson(json['name'] as Map<String, dynamic>),
  relation: $enumDecode(_$PersonRelationEnumMap, json['relation']),
  sex: $enumDecode(_$SexEnumMap, json['sex']),
  ageYears: (json['ageYears'] as num?)?.toInt(),
  birthDate: json['birthDate'] as String?,
);

Map<String, dynamic> _$NewPersonToJson(NewPerson instance) => <String, dynamic>{
  'ageYears': ?instance.ageYears,
  'birthDate': ?instance.birthDate,
  'name': instance.name,
  'relation': instance.relation,
  'sex': instance.sex,
};

const _$PersonRelationEnumMap = {
  PersonRelation.self: 'self',
  PersonRelation.child: 'child',
  PersonRelation.parent: 'parent',
  PersonRelation.spouse: 'spouse',
  PersonRelation.sibling: 'sibling',
  PersonRelation.other: 'other',
};

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
