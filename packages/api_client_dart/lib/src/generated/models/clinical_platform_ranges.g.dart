// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_platform_ranges.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalPlatformRanges _$ClinicalPlatformRangesFromJson(
  Map<String, dynamic> json,
) => ClinicalPlatformRanges(
  newVersion: json['newVersion'] as String?,
  reviewedByName: json['reviewedByName'] as String?,
  reviewedOn: json['reviewedOn'] == null
      ? null
      : DateTime.parse(json['reviewedOn'] as String),
  version: json['version'] as String,
);

Map<String, dynamic> _$ClinicalPlatformRangesToJson(
  ClinicalPlatformRanges instance,
) => <String, dynamic>{
  'newVersion': instance.newVersion,
  'reviewedByName': instance.reviewedByName,
  'reviewedOn': instance.reviewedOn?.toIso8601String(),
  'version': instance.version,
};
