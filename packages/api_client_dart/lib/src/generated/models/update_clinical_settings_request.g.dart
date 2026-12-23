// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_clinical_settings_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateClinicalSettingsRequest _$UpdateClinicalSettingsRequestFromJson(
  Map<String, dynamic> json,
) => UpdateClinicalSettingsRequest(
  clinicId: json['clinicId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  ranges: (json['ranges'] as List<dynamic>?)
      ?.map((e) => ClinicalRangeInput.fromJson(e as Map<String, dynamic>))
      .toList(),
  unsignedAfterHours: (json['unsignedAfterHours'] as num?)?.toInt(),
);

Map<String, dynamic> _$UpdateClinicalSettingsRequestToJson(
  UpdateClinicalSettingsRequest instance,
) => <String, dynamic>{
  'clinicId': instance.clinicId,
  'expectVersion': instance.expectVersion,
  'ranges': ?instance.ranges,
  'unsignedAfterHours': ?instance.unsignedAfterHours,
};
