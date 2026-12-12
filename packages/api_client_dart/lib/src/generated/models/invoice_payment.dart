// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice_payment_kind.dart';
import 'money.dart';

part 'invoice_payment.g.dart';

@JsonSerializable()
class InvoicePayment {
  const InvoicePayment({
    required this.amount,
    required this.at,
    required this.kind,
    required this.number,
    required this.receiptId,
  });

  factory InvoicePayment.fromJson(Map<String, Object?> json) =>
      _$InvoicePaymentFromJson(json);

  final Money amount;
  final DateTime at;
  final InvoicePaymentKind kind;
  @JsonKey(includeIfNull: true)
  final String? number;
  final String receiptId;

  Map<String, Object?> toJson() => _$InvoicePaymentToJson(this);
}
