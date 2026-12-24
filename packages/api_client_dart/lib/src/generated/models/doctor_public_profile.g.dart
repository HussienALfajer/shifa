// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'doctor_public_profile.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DoctorPublicProfile _$DoctorPublicProfileFromJson(Map<String, dynamic> json) =>
    DoctorPublicProfile(
      clinics: (json['clinics'] as List<dynamic>)
          .map((e) => ProfileClinic.fromJson(e as Map<String, dynamic>))
          .toList(),
      photo: json['photo'] as String?,
      text: json['text'] as String?,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$DoctorPublicProfileToJson(
  DoctorPublicProfile instance,
) => <String, dynamic>{
  'clinics': instance.clinics,
  'photo': instance.photo,
  'text': instance.text,
  'version': instance.version,
};
