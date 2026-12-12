// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'invoice_currency_request.g.dart';

@JsonSerializable()
class InvoiceCurrencyRequest {
  const InvoiceCurrencyRequest({
    required this.currency,
    required this.expectVersion,
  });

  factory InvoiceCurrencyRequest.fromJson(Map<String, Object?> json) =>
      _$InvoiceCurrencyRequestFromJson(json);

  final BillingCurrency currency;
  final int expectVersion;

  Map<String, Object?> toJson() => _$InvoiceCurrencyRequestToJson(this);
}
