// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'change_how.dart';
import 'money.dart';
import 'rate_kind.dart';
import 'rate_override.dart';
import 'receipt_line_direction.dart';

part 'receipt_line.g.dart';

@JsonSerializable()
class ReceiptLine {
  const ReceiptLine({
    required this.amount,
    required this.baseEquivalent,
    required this.credit,
    required this.currency,
    required this.direction,
    required this.how,
    required this.invoiceEquivalent,
    required this.nonCash,
    required this.override,
    required this.rate,
    required this.rateId,
    required this.rateKind,
    required this.reference,
  });

  factory ReceiptLine.fromJson(Map<String, Object?> json) =>
      _$ReceiptLineFromJson(json);

  final Money amount;
  final Money baseEquivalent;
  final bool credit;
  final BillingCurrency currency;
  final ReceiptLineDirection direction;
  @JsonKey(includeIfNull: true)
  final ChangeHow? how;
  final Money invoiceEquivalent;
  final bool nonCash;
  @JsonKey(includeIfNull: true)
  final RateOverride? override;
  final String rate;
  @JsonKey(includeIfNull: true)
  final String? rateId;
  final RateKind rateKind;
  @JsonKey(includeIfNull: true)
  final String? reference;

  Map<String, Object?> toJson() => _$ReceiptLineToJson(this);
}
