// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_health.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveHealth _$SaveHealthFromJson(Map<String, dynamic> json) => SaveHealth(
  allergies: json['allergies'] == null
      ? null
      : HealthAnswerInput.fromJson(json['allergies'] as Map<String, dynamic>),
  blood: $enumDecodeNullable(_$BloodGroupEnumMap, json['blood']),
  chronic: json['chronic'] == null
      ? null
      : HealthAnswerInput.fromJson(json['chronic'] as Map<String, dynamic>),
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  medicines: json['medicines'] == null
      ? null
      : HealthAnswerInput.fromJson(json['medicines'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SaveHealthToJson(SaveHealth instance) =>
    <String, dynamic>{
      'allergies': instance.allergies,
      'blood': instance.blood,
      'chronic': instance.chronic,
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'medicines': instance.medicines,
    };

const _$BloodGroupEnumMap = {
  BloodGroup.undefined0: 'A+',
  BloodGroup.a: 'A-',
  BloodGroup.undefined1: 'B+',
  BloodGroup.b: 'B-',
  BloodGroup.undefined2: 'AB+',
  BloodGroup.ab: 'AB-',
  BloodGroup.undefined3: 'O+',
  BloodGroup.o: 'O-',
  BloodGroup.unknown: 'unknown',
};
