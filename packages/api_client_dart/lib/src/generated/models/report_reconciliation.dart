// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'report_reconciliation.g.dart';

@JsonSerializable()
class ReportReconciliation {
  const ReportReconciliation({
    required this.collected,
    required this.creditAdded,
    required this.creditRefunded,
    required this.creditUsed,
    required this.difference,
    required this.ok,
    required this.received,
    required this.rounding,
  });

  factory ReportReconciliation.fromJson(Map<String, Object?> json) =>
      _$ReportReconciliationFromJson(json);

  final Money collected;
  final Money creditAdded;
  final Money creditRefunded;
  final Money creditUsed;
  final Money difference;
  final bool ok;
  final Money received;
  final Money rounding;

  Map<String, Object?> toJson() => _$ReportReconciliationToJson(this);
}
