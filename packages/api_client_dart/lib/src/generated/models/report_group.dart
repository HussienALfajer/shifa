// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_cell.dart';
import 'report_installment.dart';

part 'report_group.g.dart';

@JsonSerializable()
class ReportGroup {
  const ReportGroup({
    required this.installment,
    required this.key,
    required this.label,
    required this.rowsKey,
    required this.values,
  });

  factory ReportGroup.fromJson(Map<String, Object?> json) =>
      _$ReportGroupFromJson(json);

  @JsonKey(includeIfNull: true)
  final ReportInstallment? installment;
  final String key;
  @JsonKey(includeIfNull: true)
  final String? label;
  @JsonKey(includeIfNull: true)
  final String? rowsKey;
  final List<ReportCell> values;

  Map<String, Object?> toJson() => _$ReportGroupToJson(this);
}
