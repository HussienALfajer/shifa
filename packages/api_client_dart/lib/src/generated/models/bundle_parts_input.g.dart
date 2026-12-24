// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bundle_parts_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BundlePartsInput _$BundlePartsInputFromJson(Map<String, dynamic> json) =>
    BundlePartsInput(
      advice: json['advice'] as String?,
      diagnoses: (json['diagnoses'] as List<dynamic>)
          .map((e) => BundleDiagnosisInput.fromJson(e as Map<String, dynamic>))
          .toList(),
      followUp: $enumDecodeNullable(_$BundleFollowUpEnumMap, json['followUp']),
      lines: (json['lines'] as List<dynamic>)
          .map((e) => RxTemplateLineInput.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$BundlePartsInputToJson(BundlePartsInput instance) =>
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
