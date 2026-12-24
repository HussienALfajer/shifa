// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_column.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportColumn _$ReportColumnFromJson(Map<String, dynamic> json) => ReportColumn(
  key: json['key'] as String,
  rows: json['rows'] as bool,
  type: $enumDecode(_$ReportColumnTypeEnumMap, json['type']),
);

Map<String, dynamic> _$ReportColumnToJson(ReportColumn instance) =>
    <String, dynamic>{
      'key': instance.key,
      'rows': instance.rows,
      'type': instance.type,
    };

const _$ReportColumnTypeEnumMap = {
  ReportColumnType.text: 'text',
  ReportColumnType.code: 'code',
  ReportColumnType.money: 'money',
  ReportColumnType.count: 'count',
  ReportColumnType.percent: 'percent',
  ReportColumnType.date: 'date',
};
