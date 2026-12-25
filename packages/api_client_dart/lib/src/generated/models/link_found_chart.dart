// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'link_found_chart.g.dart';

@JsonSerializable()
class LinkFoundChart {
  const LinkFoundChart({
    required this.birthYear,
    required this.commandId,
    required this.personId,
  });

  factory LinkFoundChart.fromJson(Map<String, Object?> json) =>
      _$LinkFoundChartFromJson(json);

  final int birthYear;
  final String commandId;
  final String personId;

  Map<String, Object?> toJson() => _$LinkFoundChartToJson(this);
}
