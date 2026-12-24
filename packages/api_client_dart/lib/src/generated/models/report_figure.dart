// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'report_cell.dart';

part 'report_figure.g.dart';

@JsonSerializable()
class ReportFigure {
  const ReportFigure({
    required this.changePct,
    required this.key,
    required this.own,
    required this.previous,
    required this.rowsKey,
    required this.value,
  });

  factory ReportFigure.fromJson(Map<String, Object?> json) =>
      _$ReportFigureFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? changePct;
  final String key;
  final List<Money> own;
  @JsonKey(includeIfNull: true)
  final ReportCell? previous;
  @JsonKey(includeIfNull: true)
  final String? rowsKey;
  final ReportCell value;

  Map<String, Object?> toJson() => _$ReportFigureToJson(this);
}
