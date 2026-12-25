// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_history_item_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddHistoryItemRequest _$AddHistoryItemRequestFromJson(
  Map<String, dynamic> json,
) => AddHistoryItemRequest(
  type: $enumDecode(_$HistoryTypeEnumMap, json['type']),
  flagged: json['flagged'] as bool? ?? false,
  agent: json['agent'] as String?,
  anticoagulant: json['anticoagulant'] as bool?,
  code: json['code'] as String?,
  dose: json['dose'] as String?,
  expectedDate: json['expectedDate'] as String?,
  listVersion: json['listVersion'] as String?,
  name: json['name'] as String?,
  reaction: json['reaction'] as String?,
  severity: $enumDecodeNullable(_$AllergySeverityEnumMap, json['severity']),
  sinceYear: (json['sinceYear'] as num?)?.toInt(),
  text: json['text'] as String?,
  year: (json['year'] as num?)?.toInt(),
);

Map<String, dynamic> _$AddHistoryItemRequestToJson(
  AddHistoryItemRequest instance,
) => <String, dynamic>{
  'agent': ?instance.agent,
  'anticoagulant': ?instance.anticoagulant,
  'code': ?instance.code,
  'dose': ?instance.dose,
  'expectedDate': ?instance.expectedDate,
  'flagged': instance.flagged,
  'listVersion': ?instance.listVersion,
  'name': ?instance.name,
  'reaction': ?instance.reaction,
  'severity': ?instance.severity,
  'sinceYear': ?instance.sinceYear,
  'text': ?instance.text,
  'type': instance.type,
  'year': ?instance.year,
};

const _$HistoryTypeEnumMap = {
  HistoryType.allergy: 'allergy',
  HistoryType.chronic: 'chronic',
  HistoryType.medication: 'medication',
  HistoryType.surgery: 'surgery',
  HistoryType.family: 'family',
  HistoryType.social: 'social',
  HistoryType.pregnancy: 'pregnancy',
  HistoryType.bloodGroup: 'blood_group',
};

const _$AllergySeverityEnumMap = {
  AllergySeverity.mild: 'mild',
  AllergySeverity.moderate: 'moderate',
  AllergySeverity.severe: 'severe',
};
