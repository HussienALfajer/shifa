// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'billing_cash_unit.g.dart';

@JsonSerializable()
class BillingCashUnit {
  const BillingCashUnit({
    required this.currency,
    required this.notes,
    required this.unit,
  });

  factory BillingCashUnit.fromJson(Map<String, Object?> json) =>
      _$BillingCashUnitFromJson(json);

  final BillingCurrency currency;
  final List<String> notes;
  final String unit;

  Map<String, Object?> toJson() => _$BillingCashUnitToJson(this);
}
