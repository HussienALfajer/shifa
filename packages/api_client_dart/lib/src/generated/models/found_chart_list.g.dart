// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'found_chart_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FoundChartList _$FoundChartListFromJson(Map<String, dynamic> json) =>
    FoundChartList(
      items: (json['items'] as List<dynamic>)
          .map((e) => FoundChart.fromJson(e as Map<String, dynamic>))
          .toList(),
      unavailable: (json['unavailable'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$FoundChartListToJson(FoundChartList instance) =>
    <String, dynamic>{
      'items': instance.items,
      'unavailable': instance.unavailable,
    };
