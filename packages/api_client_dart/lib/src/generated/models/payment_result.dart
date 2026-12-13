// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice.dart';
import 'receipt.dart';

part 'payment_result.g.dart';

@JsonSerializable()
class PaymentResult {
  const PaymentResult({required this.invoices, required this.receipt});

  factory PaymentResult.fromJson(Map<String, Object?> json) =>
      _$PaymentResultFromJson(json);

  final List<Invoice> invoices;
  final Receipt receipt;

  Map<String, Object?> toJson() => _$PaymentResultToJson(this);
}
