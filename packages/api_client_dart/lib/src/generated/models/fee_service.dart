// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'minor_units.dart';

part 'fee_service.g.dart';

@JsonSerializable()
class FeeService {
  const FeeService({
    required this.amount,
    required this.currency,
    required this.id,
    required this.name,
  });

  factory FeeService.fromJson(Map<String, Object?> json) =>
      _$FeeServiceFromJson(json);

  final MinorUnits amount;
  final BillingCurrency currency;
  final String id;
  final String name;

  Map<String, Object?> toJson() => _$FeeServiceToJson(this);
}
