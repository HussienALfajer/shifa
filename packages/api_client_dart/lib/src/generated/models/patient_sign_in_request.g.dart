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
  client: json['client'] as String?,
  device: json['device'] == null
      ? null
      : SignInDevice.fromJson(json['device'] as Map<String, dynamic>),
  holdId: json['holdId'] as String?,
  way: $enumDecodeNullable(_$ProofWayEnumMap, json['way']),
);

Map<String, dynamic> _$PatientSignInRequestToJson(
  PatientSignInRequest instance,
) => <String, dynamic>{
  'client': ?instance.client,
  'device': ?instance.device,
  'holdId': ?instance.holdId,
  'phone': instance.phone,
  'privacyVersion': instance.privacyVersion,
  'way': ?instance.way,
};

const _$ProofWayEnumMap = {ProofWay.reception: 'reception'};
