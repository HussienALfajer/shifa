// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_chart_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitChartSummary _$VisitChartSummaryFromJson(Map<String, dynamic> json) =>
    VisitChartSummary(
      allergies: (json['allergies'] as List<dynamic>)
          .map((e) => FileAllergy.fromJson(e as Map<String, dynamic>))
          .toList(),
      chronic: (json['chronic'] as List<dynamic>)
          .map((e) => FileDisease.fromJson(e as Map<String, dynamic>))
          .toList(),
      lastVisit: json['lastVisit'] == null
          ? null
          : ChartVisit.fromJson(json['lastVisit'] as Map<String, dynamic>),
      medications: (json['medications'] as List<dynamic>)
          .map((e) => CurrentMedication.fromJson(e as Map<String, dynamic>))
          .toList(),
      noKnownAllergy: json['noKnownAllergy'] as bool,
    );

Map<String, dynamic> _$VisitChartSummaryToJson(VisitChartSummary instance) =>
    <String, dynamic>{
      'allergies': instance.allergies,
      'chronic': instance.chronic,
      'lastVisit': instance.lastVisit,
      'medications': instance.medications,
      'noKnownAllergy': instance.noKnownAllergy,
    };
