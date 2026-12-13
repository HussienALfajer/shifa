// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'rate_kind.dart';

part 'receipt_print_line.g.dart';

@JsonSerializable()
class ReceiptPrintLine {
  const ReceiptPrintLine({
    required this.amount,
    required this.currency,
    required this.invoiceEquivalent,
    required this.nonCash,
    required this.rate,
    required this.rateKind,
    required this.reference,
  });

  factory ReceiptPrintLine.fromJson(Map<String, Object?> json) =>
      _$ReceiptPrintLineFromJson(json);

  final Money amount;
  final BillingCurrency currency;
  final Money invoiceEquivalent;
  final bool nonCash;
  final String rate;
  final RateKind rateKind;
  @JsonKey(includeIfNull: true)
  final String? reference;

  Map<String, Object?> toJson() => _$ReceiptPrintLineToJson(this);
}
