// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'poster_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PosterDoctor _$PosterDoctorFromJson(Map<String, dynamic> json) => PosterDoctor(
  name: json['name'] as String,
  slug: json['slug'] as String,
  specialty: $enumDecode(_$MedicalSpecialtyEnumMap, json['specialty']),
);

Map<String, dynamic> _$PosterDoctorToJson(PosterDoctor instance) =>
    <String, dynamic>{
      'name': instance.name,
      'slug': instance.slug,
      'specialty': instance.specialty,
    };

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};
