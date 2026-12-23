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
);

Map<String, dynamic> _$ReviewClinicalListRequestToJson(
  ReviewClinicalListRequest instance,
) => <String, dynamic>{
  'note': ?instance.note,
  'reviewedOn': instance.reviewedOn,
  'reviewerName': instance.reviewerName,
};
