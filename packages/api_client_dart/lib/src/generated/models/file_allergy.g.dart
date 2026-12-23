// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_allergy.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileAllergy _$FileAllergyFromJson(Map<String, dynamic> json) => FileAllergy(
  agent: json['agent'] as String,
  historyItemId: json['historyItemId'] as String,
  reaction: json['reaction'] as String?,
  severity: $enumDecodeNullable(_$AllergySeverityEnumMap, json['severity']),
  source: $enumDecode(_$HistorySourceEnumMap, json['source']),
);

Map<String, dynamic> _$FileAllergyToJson(FileAllergy instance) =>
    <String, dynamic>{
      'agent': instance.agent,
      'historyItemId': instance.historyItemId,
      'reaction': instance.reaction,
      'severity': instance.severity,
      'source': instance.source,
    };

const _$AllergySeverityEnumMap = {
  AllergySeverity.mild: 'mild',
  AllergySeverity.moderate: 'moderate',
  AllergySeverity.severe: 'severe',
};

const _$HistorySourceEnumMap = {
  HistorySource.clinic: 'clinic',
  HistorySource.selfReported: 'self_reported',
};
