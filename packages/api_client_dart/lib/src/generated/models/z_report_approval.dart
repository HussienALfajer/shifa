// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'z_report_approval.g.dart';

@JsonSerializable()
class ZReportApproval {
  const ZReportApproval({
    required this.at,
    required this.byName,
    required this.currencies,
    required this.note,
  });

  factory ZReportApproval.fromJson(Map<String, Object?> json) =>
      _$ZReportApprovalFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final List<BillingCurrency> currencies;
  final String note;

  Map<String, Object?> toJson() => _$ZReportApprovalToJson(this);
}
