// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'billing_branch_currencies_input.g.dart';

@JsonSerializable()
class BillingBranchCurrenciesInput {
  const BillingBranchCurrenciesInput({
    required this.branchId,
    required this.enabled,
  });

  factory BillingBranchCurrenciesInput.fromJson(Map<String, Object?> json) =>
      _$BillingBranchCurrenciesInputFromJson(json);

  final String branchId;
  final List<BillingCurrency> enabled;

  Map<String, Object?> toJson() => _$BillingBranchCurrenciesInputToJson(this);
}
