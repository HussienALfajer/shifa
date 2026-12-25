// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_says.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientSays _$PatientSaysFromJson(Map<String, dynamic> json) => PatientSays(
  allergies: $enumDecodeNullable(_$PatientWordEnumMap, json['allergies']),
  at: DateTime.parse(json['at'] as String),
  chronic: $enumDecodeNullable(_$PatientWordEnumMap, json['chronic']),
  medicines: $enumDecodeNullable(_$PatientWordEnumMap, json['medicines']),
);

Map<String, dynamic> _$PatientSaysToJson(PatientSays instance) =>
    <String, dynamic>{
      'allergies': instance.allergies,
      'at': instance.at.toIso8601String(),
      'chronic': instance.chronic,
      'medicines': instance.medicines,
    };

const _$PatientWordEnumMap = {
  PatientWord.none: 'none',
  PatientWord.unknown: 'unknown',
};
