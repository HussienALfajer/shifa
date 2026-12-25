// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyPerson _$MyPersonFromJson(Map<String, dynamic> json) => MyPerson(
  id: json['id'] as String?,
  name: PersonName.fromJson(json['name'] as Map<String, dynamic>),
  relation: $enumDecode(_$PersonRelationEnumMap, json['relation']),
);

Map<String, dynamic> _$MyPersonToJson(MyPerson instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'relation': instance.relation,
};

const _$PersonRelationEnumMap = {
  PersonRelation.self: 'self',
  PersonRelation.child: 'child',
  PersonRelation.parent: 'parent',
  PersonRelation.spouse: 'spouse',
  PersonRelation.sibling: 'sibling',
  PersonRelation.other: 'other',
};
