// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'discount_kind.dart';

part 'plan_total_discount.g.dart';

@JsonSerializable()
class PlanTotalDiscount {
  const PlanTotalDiscount({
    required this.currency,
    required this.kind,
    required this.value,
  });

  factory PlanTotalDiscount.fromJson(Map<String, Object?> json) =>
      _$PlanTotalDiscountFromJson(json);

  final BillingCurrency currency;
  final DiscountKind kind;
  final String value;

  Map<String, Object?> toJson() => _$PlanTotalDiscountToJson(this);
}
