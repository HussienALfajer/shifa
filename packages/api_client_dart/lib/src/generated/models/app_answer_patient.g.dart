// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_answer_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppAnswerPatient _$AppAnswerPatientFromJson(Map<String, dynamic> json) =>
    AppAnswerPatient(
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      name: json['name'] as String?,
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$AppAnswerPatientToJson(AppAnswerPatient instance) =>
    <String, dynamic>{
      'fileNumber': instance.fileNumber,
      'id': instance.id,
      'name': instance.name,
      'sex': instance.sex,
    };

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
