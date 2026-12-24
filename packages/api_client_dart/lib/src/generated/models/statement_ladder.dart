// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'statement_ladder.g.dart';

@JsonSerializable()
class StatementLadder {
  const StatementLadder({
    required this.adjustments,
    required this.afterLab,
    required this.carriedIn,
    required this.carriedOut,
    required this.collected,
    required this.labCost,
    required this.own,
    required this.pct,
    required this.total,
  });

  factory StatementLadder.fromJson(Map<String, Object?> json) =>
      _$StatementLadderFromJson(json);

  final Money adjustments;
  final Money afterLab;
  final Money carriedIn;
  final Money carriedOut;
  final Money collected;
  final Money labCost;
  final Money own;
  @JsonKey(includeIfNull: true)
  final String? pct;
  final Money total;

  Map<String, Object?> toJson() => _$StatementLadderToJson(this);
}
