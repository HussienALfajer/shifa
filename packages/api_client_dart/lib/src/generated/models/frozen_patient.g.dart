// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'frozen_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FrozenPatient _$FrozenPatientFromJson(Map<String, dynamic> json) =>
    FrozenPatient(
      age: ClinicalAge.fromJson(json['age'] as Map<String, dynamic>),
      fileNumber: (json['fileNumber'] as num).toInt(),
      name: json['name'] as String,
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$FrozenPatientToJson(FrozenPatient instance) =>
    <String, dynamic>{
      'age': instance.age,
      'fileNumber': instance.fileNumber,
      'name': instance.name,
      'sex': instance.sex,
    };

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
