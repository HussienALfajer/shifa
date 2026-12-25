// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'found_chart_state.dart';

part 'found_chart.g.dart';

@JsonSerializable()
class FoundChart {
  const FoundChart({
    required this.clinicName,
    required this.clinicPhone,
    required this.givenName,
    required this.id,
    required this.state,
    required this.triesLeft,
  });

  factory FoundChart.fromJson(Map<String, Object?> json) =>
      _$FoundChartFromJson(json);

  final String clinicName;
  @JsonKey(includeIfNull: true)
  final String? clinicPhone;
  final String givenName;
  final String id;
  final FoundChartState state;
  final int triesLeft;

  Map<String, Object?> toJson() => _$FoundChartToJson(this);
}
