// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'diagnosis_match.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiagnosisMatch _$DiagnosisMatchFromJson(Map<String, dynamic> json) =>
    DiagnosisMatch(
      end: (json['end'] as num).toInt(),
      field: $enumDecode(_$DiagnosisMatchFieldEnumMap, json['field']),
      start: (json['start'] as num).toInt(),
    );

Map<String, dynamic> _$DiagnosisMatchToJson(DiagnosisMatch instance) =>
    <String, dynamic>{
      'end': instance.end,
      'field': instance.field,
      'start': instance.start,
    };

const _$DiagnosisMatchFieldEnumMap = {
  DiagnosisMatchField.nameAr: 'nameAr',
  DiagnosisMatchField.nameEn: 'nameEn',
  DiagnosisMatchField.code: 'code',
};
