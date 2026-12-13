// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';
import 'billing_currency.dart';

part 'session_float_input.g.dart';

@JsonSerializable()
class SessionFloatInput {
  const SessionFloatInput({required this.currency, required this.minor});

  factory SessionFloatInput.fromJson(Map<String, Object?> json) =>
      _$SessionFloatInputFromJson(json);

  final BillingCurrency currency;
  final AmountMinor minor;

  Map<String, Object?> toJson() => _$SessionFloatInputToJson(this);
}
