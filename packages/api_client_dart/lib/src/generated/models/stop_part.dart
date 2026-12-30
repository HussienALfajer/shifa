// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';

part 'stop_part.g.dart';

@JsonSerializable()
class StopPart {
  const StopPart({
    required this.after,
    required this.before,
    required this.currency,
    required this.excess,
    required this.left,
    required this.paid,
    required this.reduction,
  });

  factory StopPart.fromJson(Map<String, Object?> json) =>
      _$StopPartFromJson(json);

  final Money after;
  final Money before;
  final BillingCurrency currency;
  final Money excess;
  final Money left;
  final Money paid;
  final Money reduction;

  Map<String, Object?> toJson() => _$StopPartToJson(this);
}
