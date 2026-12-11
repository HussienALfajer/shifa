// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'billing_branch_currencies.g.dart';

@JsonSerializable()
class BillingBranchCurrencies {
  const BillingBranchCurrencies({
    required this.branchId,
    required this.enabled,
    required this.lockedOn,
  });

  factory BillingBranchCurrencies.fromJson(Map<String, Object?> json) =>
      _$BillingBranchCurrenciesFromJson(json);

  final String branchId;
  final List<BillingCurrency> enabled;
  final List<BillingCurrency> lockedOn;

  Map<String, Object?> toJson() => _$BillingBranchCurrenciesToJson(this);
}
