// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_review.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListReview _$ClinicalListReviewFromJson(Map<String, dynamic> json) =>
    ClinicalListReview(
      note: json['note'] as String?,
      reviewedOn: DateTime.parse(json['reviewedOn'] as String),
      reviewerName: json['reviewerName'] as String,
    );

Map<String, dynamic> _$ClinicalListReviewToJson(ClinicalListReview instance) =>
    <String, dynamic>{
      'note': instance.note,
      'reviewedOn': instance.reviewedOn.toIso8601String(),
      'reviewerName': instance.reviewerName,
    };
