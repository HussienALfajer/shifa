// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_platform_ranges.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalPlatformRanges _$ClinicalPlatformRangesFromJson(
  Map<String, dynamic> json,
) => ClinicalPlatformRanges(
  hidden: json['hidden'] as bool,
  newVersion: json['newVersion'] as String?,
  reviewedByName: json['reviewedByName'] as String?,
  reviewedOn: json['reviewedOn'] as String?,
  version: json['version'] as String,
);

Map<String, dynamic> _$ClinicalPlatformRangesToJson(
  ClinicalPlatformRanges instance,
) => <String, dynamic>{
  'hidden': instance.hidden,
  'newVersion': instance.newVersion,
  'reviewedByName': instance.reviewedByName,
  'reviewedOn': instance.reviewedOn,
  'version': instance.version,
};
