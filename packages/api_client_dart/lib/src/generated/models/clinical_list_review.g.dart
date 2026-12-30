// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_review.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListReview _$ClinicalListReviewFromJson(Map<String, dynamic> json) =>
    ClinicalListReview(
      note: json['note'] as String?,
      profession: $enumDecodeNullable(
        _$ReviewerProfessionEnumMap,
        json['profession'],
      ),
      reviewedOn: json['reviewedOn'] as String,
      reviewerName: json['reviewerName'] as String,
      reviewerRole: $enumDecodeNullable(
        _$ReviewerRoleEnumMap,
        json['reviewerRole'],
      ),
    );

Map<String, dynamic> _$ClinicalListReviewToJson(ClinicalListReview instance) =>
    <String, dynamic>{
      'note': instance.note,
      'profession': instance.profession,
      'reviewedOn': instance.reviewedOn,
      'reviewerName': instance.reviewerName,
      'reviewerRole': instance.reviewerRole,
    };

const _$ReviewerProfessionEnumMap = {
  ReviewerProfession.dentist: 'dentist',
  ReviewerProfession.lawyer: 'lawyer',
};

const _$ReviewerRoleEnumMap = {
  ReviewerRole.pharmacist: 'pharmacist',
  ReviewerRole.doctor: 'doctor',
};
