// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'similar_charts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SimilarCharts _$SimilarChartsFromJson(Map<String, dynamic> json) =>
    SimilarCharts(
      existing: ComparedChart.fromJson(
        json['existing'] as Map<String, dynamic>,
      ),
      online: ComparedChart.fromJson(json['online'] as Map<String, dynamic>),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$SimilarChartsToJson(SimilarCharts instance) =>
    <String, dynamic>{
      'existing': instance.existing,
      'online': instance.online,
      'version': instance.version,
    };
