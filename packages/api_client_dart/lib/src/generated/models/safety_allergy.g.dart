// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'safety_allergy.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SafetyAllergy _$SafetyAllergyFromJson(Map<String, dynamic> json) =>
    SafetyAllergy(
      agent: json['agent'] as String,
      historyItemId: json['historyItemId'] as String,
      reaction: json['reaction'] as String?,
      revision: (json['revision'] as num).toInt(),
      severity: $enumDecodeNullable(_$AllergySeverityEnumMap, json['severity']),
    );

Map<String, dynamic> _$SafetyAllergyToJson(SafetyAllergy instance) =>
    <String, dynamic>{
      'agent': instance.agent,
      'historyItemId': instance.historyItemId,
      'reaction': instance.reaction,
      'revision': instance.revision,
      'severity': instance.severity,
    };

const _$AllergySeverityEnumMap = {
  AllergySeverity.mild: 'mild',
  AllergySeverity.moderate: 'moderate',
  AllergySeverity.severe: 'severe',
};
