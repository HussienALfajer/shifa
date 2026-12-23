// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'print_profile.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrintProfile _$PrintProfileFromJson(Map<String, dynamic> json) => PrintProfile(
  defaultSigning: $enumDecode(_$SigningChoiceEnumMap, json['defaultSigning']),
  licence: json['licence'] as String?,
  licenceKind: $enumDecode(_$LicenceKindEnumMap, json['licenceKind']),
  name: json['name'] as String,
  signature: json['signature'] == null
      ? null
      : SigningImage.fromJson(json['signature'] as Map<String, dynamic>),
  specialty: json['specialty'] as String?,
  stamp: json['stamp'] == null
      ? null
      : SigningImage.fromJson(json['stamp'] as Map<String, dynamic>),
  title: $enumDecode(_$DoctorTitleEnumMap, json['title']),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$PrintProfileToJson(PrintProfile instance) =>
    <String, dynamic>{
      'defaultSigning': instance.defaultSigning,
      'licence': instance.licence,
      'licenceKind': instance.licenceKind,
      'name': instance.name,
      'signature': instance.signature,
      'specialty': instance.specialty,
      'stamp': instance.stamp,
      'title': instance.title,
      'version': instance.version,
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
