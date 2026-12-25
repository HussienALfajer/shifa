// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'doctor_search.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DoctorSearch _$DoctorSearchFromJson(Map<String, dynamic> json) => DoctorSearch(
  area: json['area'] as String?,
  city: json['city'] as String?,
  cursor: json['cursor'] as String?,
  specialty: $enumDecodeNullable(_$MedicalSpecialtyEnumMap, json['specialty']),
  text: json['text'] as String?,
);

Map<String, dynamic> _$DoctorSearchToJson(DoctorSearch instance) =>
    <String, dynamic>{
      'area': ?instance.area,
      'city': ?instance.city,
      'cursor': ?instance.cursor,
      'specialty': ?instance.specialty,
      'text': ?instance.text,
    };

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};
