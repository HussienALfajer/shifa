// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'trend_vital.dart';
import 'vital_trend_point.dart';

part 'vital_trend.g.dart';

@JsonSerializable()
class VitalTrend {
  const VitalTrend({
    required this.high,
    required this.low,
    required this.points,
    required this.vital,
  });

  factory VitalTrend.fromJson(Map<String, Object?> json) =>
      _$VitalTrendFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? high;
  @JsonKey(includeIfNull: true)
  final String? low;
  final List<VitalTrendPoint> points;
  final TrendVital vital;

  Map<String, Object?> toJson() => _$VitalTrendToJson(this);
}
