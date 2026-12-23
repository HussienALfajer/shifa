// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'history_revision.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HistoryRevision _$HistoryRevisionFromJson(Map<String, dynamic> json) =>
    HistoryRevision(
      agent: json['agent'] as String?,
      anticoagulant: json['anticoagulant'] as bool?,
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      disease: json['disease'] == null
          ? null
          : NamedDiagnosis.fromJson(json['disease'] as Map<String, dynamic>),
      dose: json['dose'] as String?,
      expectedDate: json['expectedDate'] as String?,
      flagged: json['flagged'] as bool,
      name: json['name'] as String?,
      reaction: json['reaction'] as String?,
      severity: $enumDecodeNullable(_$AllergySeverityEnumMap, json['severity']),
      sinceYear: (json['sinceYear'] as num?)?.toInt(),
      text: json['text'] as String?,
      year: (json['year'] as num?)?.toInt(),
    );

Map<String, dynamic> _$HistoryRevisionToJson(HistoryRevision instance) =>
    <String, dynamic>{
      'agent': instance.agent,
      'anticoagulant': instance.anticoagulant,
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'disease': instance.disease,
      'dose': instance.dose,
      'expectedDate': instance.expectedDate,
      'flagged': instance.flagged,
      'name': instance.name,
      'reaction': instance.reaction,
      'severity': instance.severity,
      'sinceYear': instance.sinceYear,
      'text': instance.text,
      'year': instance.year,
    };

const _$AllergySeverityEnumMap = {
  AllergySeverity.mild: 'mild',
  AllergySeverity.moderate: 'moderate',
  AllergySeverity.severe: 'severe',
};
