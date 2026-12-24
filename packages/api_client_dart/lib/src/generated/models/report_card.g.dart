// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_card.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportCard _$ReportCardFromJson(Map<String, dynamic> json) => ReportCard(
  figure: json['figure'] == null
      ? null
      : ReportFigure.fromJson(json['figure'] as Map<String, dynamic>),
  key: $enumDecode(_$ReportKeyEnumMap, json['key']),
  series: (json['series'] as List<dynamic>)
      .map((e) => ReportPoint.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ReportCardToJson(ReportCard instance) =>
    <String, dynamic>{
      'figure': instance.figure,
      'key': instance.key,
      'series': instance.series,
    };

const _$ReportKeyEnumMap = {
  ReportKey.revenue: 'revenue',
  ReportKey.receivables: 'receivables',
  ReportKey.installments: 'installments',
  ReportKey.expenses: 'expenses',
  ReportKey.rounding: 'rounding',
  ReportKey.sessions: 'sessions',
  ReportKey.appointments: 'appointments',
  ReportKey.newPatients: 'new_patients',
  ReportKey.followUps: 'follow_ups',
};
