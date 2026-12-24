// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'frozen_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FrozenDoctor _$FrozenDoctorFromJson(Map<String, dynamic> json) => FrozenDoctor(
  licence: json['licence'] == null
      ? null
      : FrozenLicence.fromJson(json['licence'] as Map<String, dynamic>),
  name: json['name'] as String,
  specialty: json['specialty'] as String?,
  title: $enumDecode(_$DoctorTitleEnumMap, json['title']),
);

Map<String, dynamic> _$FrozenDoctorToJson(FrozenDoctor instance) =>
    <String, dynamic>{
      'licence': instance.licence,
      'name': instance.name,
      'specialty': instance.specialty,
      'title': instance.title,
    };

const _$DoctorTitleEnumMap = {
  DoctorTitle.dr: 'dr',
  DoctorTitle.profDr: 'prof_dr',
};
