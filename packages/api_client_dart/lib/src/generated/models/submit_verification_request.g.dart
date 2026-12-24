// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'submit_verification_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SubmitVerificationRequest _$SubmitVerificationRequestFromJson(
  Map<String, dynamic> json,
) => SubmitVerificationRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  licenceEndsOn: json['licenceEndsOn'] as PublicDay?,
  licenceNumber: json['licenceNumber'] as String,
  name: json['name'] as String,
  specialty: $enumDecode(_$MedicalSpecialtyEnumMap, json['specialty']),
);

Map<String, dynamic> _$SubmitVerificationRequestToJson(
  SubmitVerificationRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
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
