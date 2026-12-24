// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'statement_totals.g.dart';

@JsonSerializable()
class StatementTotals {
  const StatementTotals({
    required this.awaiting,
    required this.paid,
    required this.remaining,
    required this.share,
  });

  factory StatementTotals.fromJson(Map<String, Object?> json) =>
      _$StatementTotalsFromJson(json);

  final Money awaiting;
  @JsonKey(includeIfNull: true)
  final Money? paid;
  @JsonKey(includeIfNull: true)
  final Money? remaining;
  final Money share;

  Map<String, Object?> toJson() => _$StatementTotalsToJson(this);
}
