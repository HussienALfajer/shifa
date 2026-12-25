// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Person _$PersonFromJson(Map<String, dynamic> json) => Person(
  birthDate: json['birthDate'] as String,
  birthDateEstimated: json['birthDateEstimated'] as bool,
  id: json['id'] as String,
  name: PersonName.fromJson(json['name'] as Map<String, dynamic>),
  relation: $enumDecode(_$PersonRelationEnumMap, json['relation']),
  sex: $enumDecode(_$SexEnumMap, json['sex']),
);

Map<String, dynamic> _$PersonToJson(Person instance) => <String, dynamic>{
  'birthDate': instance.birthDate,
  'birthDateEstimated': instance.birthDateEstimated,
  'id': instance.id,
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
