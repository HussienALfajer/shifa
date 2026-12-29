// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'currency_plan.g.dart';

@JsonSerializable()
class CurrencyPlan {
  const CurrencyPlan({
    required this.branchId,
    required this.currency,
    required this.fileNumber,
    required this.planId,
    required this.planName,
  });

  factory CurrencyPlan.fromJson(Map<String, Object?> json) =>
      _$CurrencyPlanFromJson(json);

  final String branchId;
  final BillingCurrency currency;
  final int fileNumber;
  final String planId;
  final String planName;

  Map<String, Object?> toJson() => _$CurrencyPlanToJson(this);
}
