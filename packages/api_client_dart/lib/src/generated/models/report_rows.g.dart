// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_rows.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportRows _$ReportRowsFromJson(Map<String, dynamic> json) => ReportRows(
  columns: (json['columns'] as List<dynamic>)
      .map((e) => ReportColumn.fromJson(e as Map<String, dynamic>))
      .toList(),
  count: (json['count'] as num).toInt(),
  items: (json['items'] as List<dynamic>)
      .map((e) => ReportRow.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextCursor: json['nextCursor'] as String?,
  total: json['total'] == null
      ? null
      : ReportCell.fromJson(json['total'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReportRowsToJson(ReportRows instance) =>
    <String, dynamic>{
      'columns': instance.columns,
      'count': instance.count,
      'items': instance.items,
      'nextCursor': instance.nextCursor,
      'total': instance.total,
    };
