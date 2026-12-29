// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';

part 'paper_total.g.dart';

@JsonSerializable()
class PaperTotal {
  const PaperTotal({
    required this.before,
    required this.currency,
    required this.net,
  });

  factory PaperTotal.fromJson(Map<String, Object?> json) =>
      _$PaperTotalFromJson(json);

  final Money before;
  final BillingCurrency currency;
  final Money net;

  Map<String, Object?> toJson() => _$PaperTotalToJson(this);
}
