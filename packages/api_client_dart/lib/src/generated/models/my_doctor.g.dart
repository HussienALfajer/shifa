// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyDoctor _$MyDoctorFromJson(Map<String, dynamic> json) => MyDoctor(
  name: json['name'] as String,
  slug: json['slug'] as String?,
  specialty: $enumDecodeNullable(_$MedicalSpecialtyEnumMap, json['specialty']),
);

Map<String, dynamic> _$MyDoctorToJson(MyDoctor instance) => <String, dynamic>{
  'name': instance.name,
  'slug': instance.slug,
  'specialty': instance.specialty,
};

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};
