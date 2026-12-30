// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_head.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientHead _$PatientHeadFromJson(Map<String, dynamic> json) => PatientHead(
  age: ClinicalAge.fromJson(json['age'] as Map<String, dynamic>),
  ageBand: $enumDecode(_$AgeBandEnumMap, json['ageBand']),
  displayName: json['displayName'] as String,
  fileNumber: (json['fileNumber'] as num).toInt(),
  id: json['id'] as String,
  mergedInto: json['mergedInto'] == null
      ? null
      : MergedInto.fromJson(json['mergedInto'] as Map<String, dynamic>),
  sex: $enumDecode(_$SexEnumMap, json['sex']),
  overdue: (json['overdue'] as List<dynamic>?)
      ?.map((e) => OverdueAmount.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PatientHeadToJson(PatientHead instance) =>
    <String, dynamic>{
      'age': instance.age,
      'ageBand': instance.ageBand,
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
      'mergedInto': instance.mergedInto,
      'overdue': ?instance.overdue,
      'sex': instance.sex,
    };

const _$AgeBandEnumMap = {
  AgeBand.infant: 'infant',
  AgeBand.child: 'child',
  AgeBand.adult: 'adult',
};

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
