// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'similar_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SimilarChart _$SimilarChartFromJson(Map<String, dynamic> json) => SimilarChart(
  fileNumber: (json['fileNumber'] as num).toInt(),
  noShows: (json['noShows'] as num).toInt(),
  patientId: json['patientId'] as String,
);

Map<String, dynamic> _$SimilarChartToJson(SimilarChart instance) =>
    <String, dynamic>{
      'fileNumber': instance.fileNumber,
      'noShows': instance.noShows,
      'patientId': instance.patientId,
    };
