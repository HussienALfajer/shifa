// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_file_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportFileRequest _$ReportFileRequestFromJson(Map<String, dynamic> json) =>
    ReportFileRequest(
      commandId: json['commandId'] as String,
      filters: ReportQuery.fromJson(json['filters'] as Map<String, dynamic>),
      format: $enumDecode(_$ReportFileFormatEnumMap, json['format']),
      reportKey: $enumDecode(_$ReportKeyEnumMap, json['reportKey']),
    );

Map<String, dynamic> _$ReportFileRequestToJson(ReportFileRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'filters': instance.filters,
      'format': instance.format,
      'reportKey': instance.reportKey,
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
