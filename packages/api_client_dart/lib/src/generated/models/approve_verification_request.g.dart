// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'approve_verification_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ApproveVerificationRequest _$ApproveVerificationRequestFromJson(
  Map<String, dynamic> json,
) => ApproveVerificationRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  specialty: $enumDecode(_$MedicalSpecialtyEnumMap, json['specialty']),
);

Map<String, dynamic> _$ApproveVerificationRequestToJson(
  ApproveVerificationRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'specialty': instance.specialty,
};

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};
