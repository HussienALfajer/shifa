// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalSettings _$ClinicalSettingsFromJson(Map<String, dynamic> json) =>
    ClinicalSettings(
      limits: (json['limits'] as List<dynamic>)
          .map((e) => ClinicalRangeLimit.fromJson(e as Map<String, dynamic>))
          .toList(),
      platform: ClinicalPlatformRanges.fromJson(
        json['platform'] as Map<String, dynamic>,
      ),
      ranges: (json['ranges'] as List<dynamic>)
          .map((e) => ClinicalRange.fromJson(e as Map<String, dynamic>))
          .toList(),
      unsignedAfterHours: (json['unsignedAfterHours'] as num).toInt(),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$ClinicalSettingsToJson(ClinicalSettings instance) =>
    <String, dynamic>{
      'limits': instance.limits,
      'platform': instance.platform,
      'ranges': instance.ranges,
      'unsignedAfterHours': instance.unsignedAfterHours,
      'version': instance.version,
    };
