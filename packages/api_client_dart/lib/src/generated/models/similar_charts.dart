// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'compared_chart.dart';

part 'similar_charts.g.dart';

@JsonSerializable()
class SimilarCharts {
  const SimilarCharts({
    required this.existing,
    required this.online,
    required this.version,
  });

  factory SimilarCharts.fromJson(Map<String, Object?> json) =>
      _$SimilarChartsFromJson(json);

  final ComparedChart existing;
  final ComparedChart online;
  final int version;

  Map<String, Object?> toJson() => _$SimilarChartsToJson(this);
}
