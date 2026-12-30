// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';

part 'plan_copy_total.g.dart';

@JsonSerializable()
class PlanCopyTotal {
  const PlanCopyTotal({
    required this.accepted,
    required this.currency,
    required this.net,
    required this.waiting,
  });

  factory PlanCopyTotal.fromJson(Map<String, Object?> json) =>
      _$PlanCopyTotalFromJson(json);

  final Money accepted;
  final BillingCurrency currency;
  final Money net;
  final Money waiting;

  Map<String, Object?> toJson() => _$PlanCopyTotalToJson(this);
}
