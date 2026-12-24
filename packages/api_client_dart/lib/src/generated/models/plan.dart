// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'installment.dart';
import 'plan_down_payment.dart';
import 'plan_reminders.dart';

part 'plan.g.dart';

@JsonSerializable()
class Plan {
  const Plan({
    required this.currency,
    required this.downPayment,
    required this.id,
    required this.installments,
    required this.reminders,
    required this.version,
  });

  factory Plan.fromJson(Map<String, Object?> json) => _$PlanFromJson(json);

  final BillingCurrency currency;
  final PlanDownPayment downPayment;
  final String id;
  final List<Installment> installments;
  final PlanReminders reminders;
  final int version;

  Map<String, Object?> toJson() => _$PlanToJson(this);
}
