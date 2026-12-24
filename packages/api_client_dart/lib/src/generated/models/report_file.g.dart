// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_file.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportFile _$ReportFileFromJson(Map<String, dynamic> json) => ReportFile(
  bytes: (json['bytes'] as num?)?.toInt(),
  createdAt: DateTime.parse(json['createdAt'] as String),
  expiresAt: json['expiresAt'] == null
      ? null
      : DateTime.parse(json['expiresAt'] as String),
  filters: ReportFilters.fromJson(json['filters'] as Map<String, dynamic>),
  format: $enumDecode(_$ReportFileFormatEnumMap, json['format']),
  id: json['id'] as String,
  reportKey: $enumDecode(_$ReportKeyEnumMap, json['reportKey']),
  rows: (json['rows'] as num).toInt(),
  state: $enumDecode(_$ReportFileStateEnumMap, json['state']),
);

Map<String, dynamic> _$ReportFileToJson(ReportFile instance) =>
    <String, dynamic>{
      'bytes': instance.bytes,
      'createdAt': instance.createdAt.toIso8601String(),
      'expiresAt': instance.expiresAt?.toIso8601String(),
      'filters': instance.filters,
      'format': instance.format,
      'id': instance.id,
      'reportKey': instance.reportKey,
      'rows': instance.rows,
      'state': instance.state,
    };

const _$ReportFileFormatEnumMap = {
  ReportFileFormat.xlsx: 'xlsx',
  ReportFileFormat.pdf: 'pdf',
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

const _$ReportFileStateEnumMap = {
  ReportFileState.preparing: 'preparing',
  ReportFileState.ready: 'ready',
  ReportFileState.failed: 'failed',
  ReportFileState.expired: 'expired',
};
