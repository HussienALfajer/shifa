// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'person_health.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PersonHealth _$PersonHealthFromJson(Map<String, dynamic> json) => PersonHealth(
  allergies: json['allergies'] == null
      ? null
      : HealthAnswer.fromJson(json['allergies'] as Map<String, dynamic>),
  blood: $enumDecodeNullable(_$BloodGroupEnumMap, json['blood']),
  chronic: json['chronic'] == null
      ? null
      : HealthAnswer.fromJson(json['chronic'] as Map<String, dynamic>),
  medicines: json['medicines'] == null
      ? null
      : HealthAnswer.fromJson(json['medicines'] as Map<String, dynamic>),
  personId: json['personId'] as String,
  readOnly: json['readOnly'] as bool,
  sharedWith: (json['sharedWith'] as List<dynamic>)
      .map((e) => HealthClinic.fromJson(e as Map<String, dynamic>))
      .toList(),
  unavailable: (json['unavailable'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$PersonHealthToJson(PersonHealth instance) =>
    <String, dynamic>{
      'allergies': instance.allergies,
      'blood': instance.blood,
      'chronic': instance.chronic,
      'medicines': instance.medicines,
      'personId': instance.personId,
      'readOnly': instance.readOnly,
      'sharedWith': instance.sharedWith,
      'unavailable': instance.unavailable,
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'version': instance.version,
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
