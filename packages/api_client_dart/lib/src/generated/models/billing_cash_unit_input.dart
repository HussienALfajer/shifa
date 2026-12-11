// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'billing_cash_unit_input.g.dart';

@JsonSerializable()
class BillingCashUnitInput {
  const BillingCashUnitInput({required this.currency, required this.unit});

  factory BillingCashUnitInput.fromJson(Map<String, Object?> json) =>
      _$BillingCashUnitInputFromJson(json);

  final BillingCurrency currency;
  final String unit;

  Map<String, Object?> toJson() => _$BillingCashUnitInputToJson(this);
}
