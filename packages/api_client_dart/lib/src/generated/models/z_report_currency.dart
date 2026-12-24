// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';

part 'z_report_currency.g.dart';

@JsonSerializable()
class ZReportCurrency {
  const ZReportCurrency({
    required this.counted,
    required this.currency,
    required this.difference,
    required this.doctorPayouts,
    required this.expected,
    required this.expenses,
    required this.float,
    required this.floatAdjustments,
    required this.refunds,
    required this.safeDeposits,
    required this.sales,
  });

  factory ZReportCurrency.fromJson(Map<String, Object?> json) =>
      _$ZReportCurrencyFromJson(json);

  final Money counted;
  final BillingCurrency currency;
  final Money difference;
  final Money doctorPayouts;
  final Money expected;
  final Money expenses;
  final Money float;
  final Money floatAdjustments;
  final Money refunds;
  final Money safeDeposits;
  final Money sales;

  Map<String, Object?> toJson() => _$ZReportCurrencyToJson(this);
}
