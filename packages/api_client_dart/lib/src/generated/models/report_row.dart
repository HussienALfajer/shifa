// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'report_cell.dart';
import 'report_installment.dart';
import 'report_link.dart';

part 'report_row.g.dart';

@JsonSerializable()
class ReportRow {
  const ReportRow({
    required this.at,
    required this.cells,
    required this.id,
    required this.installment,
    required this.link,
    required this.own,
  });

  factory ReportRow.fromJson(Map<String, Object?> json) =>
      _$ReportRowFromJson(json);

  final DateTime at;
  final List<ReportCell> cells;
  final String id;
  @JsonKey(includeIfNull: true)
  final ReportInstallment? installment;
  @JsonKey(includeIfNull: true)
  final ReportLink? link;
  @JsonKey(includeIfNull: true)
  final Money? own;

  Map<String, Object?> toJson() => _$ReportRowToJson(this);
}
