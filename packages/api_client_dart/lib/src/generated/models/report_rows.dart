// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_cell.dart';
import 'report_column.dart';
import 'report_row.dart';

part 'report_rows.g.dart';

@JsonSerializable()
class ReportRows {
  const ReportRows({
    required this.columns,
    required this.count,
    required this.items,
    required this.nextCursor,
    required this.total,
  });

  factory ReportRows.fromJson(Map<String, Object?> json) =>
      _$ReportRowsFromJson(json);

  final List<ReportColumn> columns;
  final int count;
  final List<ReportRow> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  @JsonKey(includeIfNull: true)
  final ReportCell? total;

  Map<String, Object?> toJson() => _$ReportRowsToJson(this);
}
