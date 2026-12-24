// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Report _$ReportFromJson(Map<String, dynamic> json) => Report(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ReportActionEnumMap, e))
      .toList(),
  byLeadTime: (json['byLeadTime'] as List<dynamic>)
      .map((e) => ReportBreakdown.fromJson(e as Map<String, dynamic>))
      .toList(),
  byWeekday: (json['byWeekday'] as List<dynamic>)
      .map((e) => ReportBreakdown.fromJson(e as Map<String, dynamic>))
      .toList(),
  columns: (json['columns'] as List<dynamic>)
      .map((e) => ReportColumn.fromJson(e as Map<String, dynamic>))
      .toList(),
  comparedTo: json['comparedTo'] == null
      ? null
      : ReportComparison.fromJson(json['comparedTo'] as Map<String, dynamic>),
  coverage: ReportCoverage.fromJson(json['coverage'] as Map<String, dynamic>),
  doctorPayouts: json['doctorPayouts'] == null
      ? null
      : Money.fromJson(json['doctorPayouts'] as Map<String, dynamic>),
  figures: (json['figures'] as List<dynamic>)
      .map((e) => ReportFigure.fromJson(e as Map<String, dynamic>))
      .toList(),
  filters: ReportFilters.fromJson(json['filters'] as Map<String, dynamic>),
  generatedAt: DateTime.parse(json['generatedAt'] as String),
  groups: (json['groups'] as List<dynamic>)
      .map((e) => ReportGroup.fromJson(e as Map<String, dynamic>))
      .toList(),
  key: $enumDecode(_$ReportKeyEnumMap, json['key']),
  reconciliation: json['reconciliation'] == null
      ? null
      : ReportReconciliation.fromJson(
          json['reconciliation'] as Map<String, dynamic>,
        ),
  rowCount: (json['rowCount'] as num).toInt(),
  series: (json['series'] as List<dynamic>)
      .map((e) => ReportPoint.fromJson(e as Map<String, dynamic>))
      .toList(),
  seriesKeys: (json['seriesKeys'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  timeZone: json['timeZone'] as String,
  unconverted: (json['unconverted'] as List<dynamic>)
      .map((e) => ReportUnconverted.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ReportToJson(Report instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'byLeadTime': instance.byLeadTime,
  'byWeekday': instance.byWeekday,
  'columns': instance.columns,
  'comparedTo': instance.comparedTo,
  'coverage': instance.coverage,
  'doctorPayouts': instance.doctorPayouts,
  'figures': instance.figures,
  'filters': instance.filters,
  'generatedAt': instance.generatedAt.toIso8601String(),
  'groups': instance.groups,
  'key': instance.key,
  'reconciliation': instance.reconciliation,
  'rowCount': instance.rowCount,
  'series': instance.series,
  'seriesKeys': instance.seriesKeys,
  'timeZone': instance.timeZone,
  'unconverted': instance.unconverted,
};

const _$ReportActionEnumMap = {
  ReportAction.valueExport: 'export',
  ReportAction.call: 'call',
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
