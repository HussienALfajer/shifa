// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_page_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicPageDoctor _$PublicPageDoctorFromJson(Map<String, dynamic> json) =>
    PublicPageDoctor(
      branches: (json['branches'] as List<dynamic>)
          .map((e) => PublicPageBranchRef.fromJson(e as Map<String, dynamic>))
          .toList(),
      fee: FeeChoice.fromJson(json['fee'] as Map<String, dynamic>),
      hasPhoto: json['hasPhoto'] as bool,
      hidden: HiddenParts.fromJson(json['hidden'] as Map<String, dynamic>),
      listing: Listing.fromJson(json['listing'] as Map<String, dynamic>),
      memberId: json['memberId'] as String,
      name: json['name'] as String,
      slug: json['slug'] as String?,
      specialty: $enumDecodeNullable(
        _$MedicalSpecialtyEnumMap,
        json['specialty'],
      ),
      text: json['text'] as String?,
    );

Map<String, dynamic> _$PublicPageDoctorToJson(PublicPageDoctor instance) =>
    <String, dynamic>{
      'branches': instance.branches,
      'fee': instance.fee,
      'hasPhoto': instance.hasPhoto,
      'hidden': instance.hidden,
      'listing': instance.listing,
      'memberId': instance.memberId,
      'name': instance.name,
      'slug': instance.slug,
      'specialty': instance.specialty,
      'text': instance.text,
    };

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};
