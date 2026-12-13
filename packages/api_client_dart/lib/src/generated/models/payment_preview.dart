// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'receipt_allocation.dart';
import 'receipt_line.dart';

part 'payment_preview.g.dart';

@JsonSerializable()
class PaymentPreview {
  const PaymentPreview({
    required this.allocations,
    required this.applied,
    required this.currency,
    required this.drawerShort,
    required this.due,
    required this.lines,
    required this.patientCredit,
    required this.ratesSeen,
    required this.remainder,
    required this.remainderIn,
    required this.rounding,
    required this.toCredit,
  });

  factory PaymentPreview.fromJson(Map<String, Object?> json) =>
      _$PaymentPreviewFromJson(json);

  final List<ReceiptAllocation> allocations;
  final Money applied;
  final BillingCurrency currency;
  final List<BillingCurrency> drawerShort;
  final Money due;
  final List<ReceiptLine> lines;
  final Money patientCredit;
  final List<String> ratesSeen;
  final Money remainder;
  final List<Money> remainderIn;
  @JsonKey(includeIfNull: true)
  final Money? rounding;
  @JsonKey(includeIfNull: true)
  final Money? toCredit;

  Map<String, Object?> toJson() => _$PaymentPreviewToJson(this);
}
