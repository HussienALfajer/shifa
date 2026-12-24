// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_column_type.dart';

part 'report_column.g.dart';

@JsonSerializable()
class ReportColumn {
  const ReportColumn({
    required this.key,
    required this.rows,
    required this.type,
  });

  factory ReportColumn.fromJson(Map<String, Object?> json) =>
      _$ReportColumnFromJson(json);

  final String key;
  final bool rows;
  final ReportColumnType type;

  Map<String, Object?> toJson() => _$ReportColumnToJson(this);
}
