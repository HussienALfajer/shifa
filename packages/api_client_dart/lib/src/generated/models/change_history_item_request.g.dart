// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_history_item_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeHistoryItemRequest _$ChangeHistoryItemRequestFromJson(
  Map<String, dynamic> json,
) => ChangeHistoryItemRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  agent: json['agent'] as String?,
  anticoagulant: json['anticoagulant'] as bool?,
  code: json['code'] as String?,
  dose: json['dose'] as String?,
  expectedDate: json['expectedDate'] as String?,
  flagged: json['flagged'] as bool?,
  listVersion: json['listVersion'] as String?,
  name: json['name'] as String?,
  reaction: json['reaction'] as String?,
  severity: $enumDecodeNullable(_$AllergySeverityEnumMap, json['severity']),
  sinceYear: (json['sinceYear'] as num?)?.toInt(),
  text: json['text'] as String?,
  year: (json['year'] as num?)?.toInt(),
);

Map<String, dynamic> _$ChangeHistoryItemRequestToJson(
  ChangeHistoryItemRequest instance,
) => <String, dynamic>{
  'agent': ?instance.agent,
  'anticoagulant': ?instance.anticoagulant,
  'code': ?instance.code,
  'dose': ?instance.dose,
  'expectVersion': instance.expectVersion,
  'expectedDate': ?instance.expectedDate,
  'flagged': ?instance.flagged,
  'listVersion': ?instance.listVersion,
  'name': ?instance.name,
  'reaction': ?instance.reaction,
  'severity': ?instance.severity,
  'sinceYear': ?instance.sinceYear,
  'text': ?instance.text,
  'year': ?instance.year,
};

const _$AllergySeverityEnumMap = {
  AllergySeverity.mild: 'mild',
  AllergySeverity.moderate: 'moderate',
  AllergySeverity.severe: 'severe',
};
