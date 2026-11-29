// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'chart_read_entry.dart';

part 'chart_read_page.g.dart';

@JsonSerializable()
class ChartReadPage {
  const ChartReadPage({
    required this.page,
    required this.pageSize,
    required this.reads,
    required this.supportTotal,
    required this.total,
  });

  factory ChartReadPage.fromJson(Map<String, Object?> json) =>
      _$ChartReadPageFromJson(json);

  final int page;
  final int pageSize;
  final List<ChartReadEntry> reads;
  final int supportTotal;
  final int total;

  Map<String, Object?> toJson() => _$ChartReadPageToJson(this);
}
