// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_sign_in_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientSignInRequest _$PatientSignInRequestFromJson(
  Map<String, dynamic> json,
) => PatientSignInRequest(
  phone: json['phone'] as String,
  privacyVersion: (json['privacyVersion'] as num).toInt(),
  holdId: json['holdId'] as String?,
);

Map<String, dynamic> _$PatientSignInRequestToJson(
  PatientSignInRequest instance,
) => <String, dynamic>{
  'holdId': ?instance.holdId,
  'phone': instance.phone,
  'privacyVersion': instance.privacyVersion,
};
