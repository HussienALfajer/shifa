// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_mark.dart';

part 'vital_trend_point.g.dart';

@JsonSerializable()
class VitalTrendPoint {
  const VitalTrendPoint({
    required this.mark,
    required this.takenAt,
    required this.value,
  });

  factory VitalTrendPoint.fromJson(Map<String, Object?> json) =>
      _$VitalTrendPointFromJson(json);

  @JsonKey(includeIfNull: true)
  final VitalMark? mark;
  final DateTime takenAt;
  final String value;

  Map<String, Object?> toJson() => _$VitalTrendPointToJson(this);
}
