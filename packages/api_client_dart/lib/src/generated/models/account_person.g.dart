// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountPerson _$AccountPersonFromJson(Map<String, dynamic> json) =>
    AccountPerson(
      appointments: (json['appointments'] as num).toInt(),
      birthDate: json['birthDate'] as String,
      birthDateEstimated: json['birthDateEstimated'] as bool,
      id: json['id'] as String,
      isHolder: json['isHolder'] as bool,
      links: (json['links'] as List<dynamic>)
          .map((e) => ChartLink.fromJson(e as Map<String, dynamic>))
          .toList(),
      minor: json['minor'] as bool,
      name: PersonName.fromJson(json['name'] as Map<String, dynamic>),
      relation: $enumDecode(_$PersonRelationEnumMap, json['relation']),
      sex: $enumDecode(_$SexEnumMap, json['sex']),
      turns18On: json['turns18On'] as String?,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$AccountPersonToJson(AccountPerson instance) =>
    <String, dynamic>{
      'appointments': instance.appointments,
      'birthDate': instance.birthDate,
      'birthDateEstimated': instance.birthDateEstimated,
      'id': instance.id,
      'isHolder': instance.isHolder,
      'links': instance.links,
      'minor': instance.minor,
      'name': instance.name,
      'relation': instance.relation,
      'sex': instance.sex,
      'turns18On': instance.turns18On,
      'version': instance.version,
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
