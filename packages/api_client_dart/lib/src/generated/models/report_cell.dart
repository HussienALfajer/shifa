// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'report_cell.g.dart';

@JsonSerializable()
class ReportCell {
  const ReportCell({
    this.code,
    this.count,
    this.date,
    this.money,
    this.percent,
    this.text,
  });

  factory ReportCell.fromJson(Map<String, Object?> json) =>
      _$ReportCellFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? code;
  @JsonKey(includeIfNull: false)
  final int? count;
  @JsonKey(includeIfNull: false)
  final String? date;
  @JsonKey(includeIfNull: false)
  final Money? money;
  @JsonKey(includeIfNull: false)
  final String? percent;
  @JsonKey(includeIfNull: false)
  final String? text;

  Map<String, Object?> toJson() => _$ReportCellToJson(this);
}
