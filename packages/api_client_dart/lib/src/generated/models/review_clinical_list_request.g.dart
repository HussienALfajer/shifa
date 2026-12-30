// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_clinical_list_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewClinicalListRequest _$ReviewClinicalListRequestFromJson(
  Map<String, dynamic> json,
) => ReviewClinicalListRequest(
  reviewedOn: json['reviewedOn'] as String,
  reviewerName: json['reviewerName'] as String,
  note: json['note'] as String?,
  profession: $enumDecodeNullable(
    _$ReviewerProfessionEnumMap,
    json['profession'],
  ),
  reviewerRole: $enumDecodeNullable(
    _$ReviewerRoleEnumMap,
    json['reviewerRole'],
  ),
);

Map<String, dynamic> _$ReviewClinicalListRequestToJson(
  ReviewClinicalListRequest instance,
) => <String, dynamic>{
  'note': ?instance.note,
  'profession': ?instance.profession,
  'reviewedOn': instance.reviewedOn,
  'reviewerName': instance.reviewerName,
  'reviewerRole': ?instance.reviewerRole,
};

const _$ReviewerProfessionEnumMap = {
  ReviewerProfession.dentist: 'dentist',
  ReviewerProfession.lawyer: 'lawyer',
};

const _$ReviewerRoleEnumMap = {
  ReviewerRole.pharmacist: 'pharmacist',
  ReviewerRole.doctor: 'doctor',
};
