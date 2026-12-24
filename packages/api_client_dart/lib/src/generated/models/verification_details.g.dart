// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'verification_details.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VerificationDetails _$VerificationDetailsFromJson(Map<String, dynamic> json) =>
    VerificationDetails(
      licenceEndsOn: json['licenceEndsOn'] as PublicDay?,
      licenceNumber: json['licenceNumber'] as String,
      name: json['name'] as String,
      specialty: $enumDecode(_$MedicalSpecialtyEnumMap, json['specialty']),
    );

Map<String, dynamic> _$VerificationDetailsToJson(
  VerificationDetails instance,
) => <String, dynamic>{
  'licenceEndsOn': instance.licenceEndsOn,
  'licenceNumber': instance.licenceNumber,
  'name': instance.name,
  'specialty': instance.specialty,
};

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};
