// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bundle_parts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BundleParts _$BundlePartsFromJson(Map<String, dynamic> json) => BundleParts(
  advice: json['advice'] as String?,
  diagnoses: (json['diagnoses'] as List<dynamic>)
      .map((e) => BundleDiagnosis.fromJson(e as Map<String, dynamic>))
      .toList(),
  followUp: $enumDecodeNullable(_$BundleFollowUpEnumMap, json['followUp']),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => BundleLine.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$BundlePartsToJson(BundleParts instance) =>
    <String, dynamic>{
      'advice': instance.advice,
      'diagnoses': instance.diagnoses,
      'followUp': instance.followUp,
      'lines': instance.lines,
    };

const _$BundleFollowUpEnumMap = {
  BundleFollowUp.value1w: '1w',
  BundleFollowUp.value2w: '2w',
  BundleFollowUp.value1m: '1m',
  BundleFollowUp.value3m: '3m',
};
