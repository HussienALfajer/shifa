// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'overdue_amount.dart';

part 'plan_account_part.g.dart';

@JsonSerializable()
class PlanAccountPart {
  const PlanAccountPart({
    required this.agreed,
    required this.currency,
    required this.done,
    required this.invoiced,
    required this.left,
    required this.overdue,
    required this.paid,
    required this.prepaid,
  });

  factory PlanAccountPart.fromJson(Map<String, Object?> json) =>
      _$PlanAccountPartFromJson(json);

  final Money agreed;
  final BillingCurrency currency;
  final Money done;
  final Money invoiced;
  final Money left;
  @JsonKey(includeIfNull: true)
  final OverdueAmount? overdue;
  final Money paid;
  final Money prepaid;

  Map<String, Object?> toJson() => _$PlanAccountPartToJson(this);
}
