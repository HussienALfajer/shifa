// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'plan_down_payment.g.dart';

@JsonSerializable()
class PlanDownPayment {
  const PlanDownPayment({required this.amount, required this.paidReceiptId});

  factory PlanDownPayment.fromJson(Map<String, Object?> json) =>
      _$PlanDownPaymentFromJson(json);

  final Money amount;
  @JsonKey(includeIfNull: true)
  final String? paidReceiptId;

  Map<String, Object?> toJson() => _$PlanDownPaymentToJson(this);
}
