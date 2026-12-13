// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'refund_line_input.g.dart';

@JsonSerializable()
class RefundLineInput {
  const RefundLineInput({required this.amount, required this.currency});

  factory RefundLineInput.fromJson(Map<String, Object?> json) =>
      _$RefundLineInputFromJson(json);

  final String amount;
  final BillingCurrency currency;

  Map<String, Object?> toJson() => _$RefundLineInputToJson(this);
}
