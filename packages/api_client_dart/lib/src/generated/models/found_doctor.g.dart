// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'found_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FoundDoctor _$FoundDoctorFromJson(Map<String, dynamic> json) => FoundDoctor(
  address: json['address'] as String,
  branches: (json['branches'] as List<dynamic>)
      .map((e) => PublicDoctorBranch.fromJson(e as Map<String, dynamic>))
      .toList(),
  clinicName: json['clinicName'] as String,
  fee: Fee.fromJson(json['fee'] as Map<String, dynamic>),
  name: json['name'] as String,
  online: $enumDecode(_$OnlineStateEnumMap, json['online']),
  photoUrl: json['photoUrl'] as String?,
  places: (json['places'] as List<dynamic>).map((e) => e as String).toList(),
  slug: json['slug'] as String,
  specialty: $enumDecode(_$MedicalSpecialtyEnumMap, json['specialty']),
  text: json['text'] as String?,
  title: $enumDecode(_$PublicTitleEnumMap, json['title']),
  verified: json['verified'] as bool,
);

Map<String, dynamic> _$FoundDoctorToJson(FoundDoctor instance) =>
    <String, dynamic>{
      'address': instance.address,
      'branches': instance.branches,
      'clinicName': instance.clinicName,
      'fee': instance.fee,
      'name': instance.name,
      'online': instance.online,
      'photoUrl': instance.photoUrl,
      'places': instance.places,
      'slug': instance.slug,
      'specialty': instance.specialty,
      'text': instance.text,
      'title': instance.title,
      'verified': instance.verified,
    };

const _$OnlineStateEnumMap = {
  OnlineState.valueOn: 'on',
  OnlineState.off: 'off',
  OnlineState.halted: 'halted',
};

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};

const _$PublicTitleEnumMap = {PublicTitle.undefined0: 'د.'};
