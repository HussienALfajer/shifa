// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'statement_head.dart';
import 'statement_month.dart';
import 'statement_totals.dart';

part 'statement_list.g.dart';

@JsonSerializable()
class StatementList {
  const StatementList({
    required this.items,
    required this.month,
    required this.months,
    required this.totals,
  });

  factory StatementList.fromJson(Map<String, Object?> json) =>
      _$StatementListFromJson(json);

  final List<StatementHead> items;
  final StatementMonth month;
  final List<StatementMonth> months;
  final StatementTotals totals;

  Map<String, Object?> toJson() => _$StatementListToJson(this);
}
