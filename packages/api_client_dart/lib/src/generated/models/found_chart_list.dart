// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'found_chart.dart';

part 'found_chart_list.g.dart';

@JsonSerializable()
class FoundChartList {
  const FoundChartList({required this.items, required this.unavailable});

  factory FoundChartList.fromJson(Map<String, Object?> json) =>
      _$FoundChartListFromJson(json);

  final List<FoundChart> items;
  final List<String> unavailable;

  Map<String, Object?> toJson() => _$FoundChartListToJson(this);
}
