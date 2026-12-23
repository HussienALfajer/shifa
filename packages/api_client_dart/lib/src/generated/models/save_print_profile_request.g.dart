// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_print_profile_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SavePrintProfileRequest _$SavePrintProfileRequestFromJson(
  Map<String, dynamic> json,
) => SavePrintProfileRequest(
  defaultSigning: $enumDecode(_$SigningChoiceEnumMap, json['defaultSigning']),
  expectVersion: (json['expectVersion'] as num).toInt(),
  licence: json['licence'] as String?,
  licenceKind: $enumDecode(_$LicenceKindEnumMap, json['licenceKind']),
  specialty: json['specialty'] as String,
  title: $enumDecode(_$DoctorTitleEnumMap, json['title']),
  signature: json['signature'] == null
      ? null
      : SigningImage.fromJson(json['signature'] as Map<String, dynamic>),
  stamp: json['stamp'] == null
      ? null
      : SigningImage.fromJson(json['stamp'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SavePrintProfileRequestToJson(
  SavePrintProfileRequest instance,
) => <String, dynamic>{
  'defaultSigning': instance.defaultSigning,
  'expectVersion': instance.expectVersion,
  'licence': instance.licence,
  'licenceKind': instance.licenceKind,
  'signature': ?instance.signature,
  'specialty': instance.specialty,
  'stamp': ?instance.stamp,
  'title': instance.title,
};

const _$SigningChoiceEnumMap = {
  SigningChoice.hand: 'hand',
  SigningChoice.image: 'image',
};

const _$LicenceKindEnumMap = {
  LicenceKind.licence: 'licence',
  LicenceKind.syndicate: 'syndicate',
};

const _$DoctorTitleEnumMap = {
  DoctorTitle.dr: 'dr',
  DoctorTitle.profDr: 'prof_dr',
};
