// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chart_read_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChartReadPage _$ChartReadPageFromJson(Map<String, dynamic> json) =>
    ChartReadPage(
      page: (json['page'] as num).toInt(),
      pageSize: (json['pageSize'] as num).toInt(),
      reads: (json['reads'] as List<dynamic>)
          .map((e) => ChartReadEntry.fromJson(e as Map<String, dynamic>))
          .toList(),
      supportTotal: (json['supportTotal'] as num).toInt(),
      total: (json['total'] as num).toInt(),
    );

Map<String, dynamic> _$ChartReadPageToJson(ChartReadPage instance) =>
    <String, dynamic>{
      'page': instance.page,
      'pageSize': instance.pageSize,
      'reads': instance.reads,
      'supportTotal': instance.supportTotal,
      'total': instance.total,
    };
