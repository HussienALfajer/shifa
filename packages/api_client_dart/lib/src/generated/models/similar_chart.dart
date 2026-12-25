// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'similar_chart.g.dart';

@JsonSerializable()
class SimilarChart {
  const SimilarChart({
    required this.fileNumber,
    required this.noShows,
    required this.patientId,
  });

  factory SimilarChart.fromJson(Map<String, Object?> json) =>
      _$SimilarChartFromJson(json);

  final int fileNumber;
  final int noShows;
  final String patientId;

  Map<String, Object?> toJson() => _$SimilarChartToJson(this);
}
