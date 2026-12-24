// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'statement_cause.dart';
import 'statement_month.dart';

part 'statement_adjustment.g.dart';

@JsonSerializable()
class StatementAdjustment {
  const StatementAdjustment({
    required this.amount,
    required this.causeKey,
    required this.invoiceId,
    required this.month,
    required this.onValue,
    required this.patientName,
    required this.service,
  });

  factory StatementAdjustment.fromJson(Map<String, Object?> json) =>
      _$StatementAdjustmentFromJson(json);

  final Money amount;
  final StatementCause causeKey;
  final String invoiceId;
  final StatementMonth month;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;
  @JsonKey(includeIfNull: true)
  final String? patientName;
  final String service;

  Map<String, Object?> toJson() => _$StatementAdjustmentToJson(this);
}
