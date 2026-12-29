// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';

part 'plan_total.g.dart';

@JsonSerializable()
class PlanTotal {
  const PlanTotal({
    required this.accepted,
    required this.before,
    required this.currency,
    required this.net,
  });

  factory PlanTotal.fromJson(Map<String, Object?> json) =>
      _$PlanTotalFromJson(json);

  final Money accepted;
  final Money before;
  final BillingCurrency currency;
  final Money net;

  Map<String, Object?> toJson() => _$PlanTotalToJson(this);
}
