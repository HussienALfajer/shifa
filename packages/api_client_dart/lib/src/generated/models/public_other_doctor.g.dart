// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_other_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicOtherDoctor _$PublicOtherDoctorFromJson(Map<String, dynamic> json) =>
    PublicOtherDoctor(
      name: json['name'] as String,
      photoUrl: json['photoUrl'] as String?,
      slug: json['slug'] as String,
      specialty: $enumDecode(_$MedicalSpecialtyEnumMap, json['specialty']),
    );

Map<String, dynamic> _$PublicOtherDoctorToJson(PublicOtherDoctor instance) =>
    <String, dynamic>{
      'name': instance.name,
      'photoUrl': instance.photoUrl,
      'slug': instance.slug,
      'specialty': instance.specialty,
    };

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};
