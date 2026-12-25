// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_request_person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineRequestPerson _$OnlineRequestPersonFromJson(Map<String, dynamic> json) =>
    OnlineRequestPerson(
      ageYears: (json['ageYears'] as num).toInt(),
      name: json['name'] as String?,
      patientId: json['patientId'] as String,
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$OnlineRequestPersonToJson(
  OnlineRequestPerson instance,
) => <String, dynamic>{
  'ageYears': instance.ageYears,
  'name': instance.name,
  'patientId': instance.patientId,
  'sex': instance.sex,
};

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
