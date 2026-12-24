// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'statement_line.g.dart';

@JsonSerializable()
class StatementLine {
  const StatementLine({
    required this.collected,
    required this.invoiceId,
    required this.labCost,
    required this.onValue,
    required this.own,
    required this.patientName,
    required this.pct,
    required this.receiptId,
    required this.service,
    required this.share,
  });

  factory StatementLine.fromJson(Map<String, Object?> json) =>
      _$StatementLineFromJson(json);

  final Money collected;
  final String invoiceId;
  final Money labCost;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;
  final Money own;
  @JsonKey(includeIfNull: true)
  final String? patientName;
  @JsonKey(includeIfNull: true)
  final String? pct;
  final String receiptId;
  final String service;
  final Money share;

  Map<String, Object?> toJson() => _$StatementLineToJson(this);
}
