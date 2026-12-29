// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'price_minor.dart';

part 'service_price_row.g.dart';

@JsonSerializable()
class ServicePriceRow {
  const ServicePriceRow({
    required this.currency,
    required this.expectVersion,
    required this.id,
    required this.price,
  });

  factory ServicePriceRow.fromJson(Map<String, Object?> json) =>
      _$ServicePriceRowFromJson(json);

  final BillingCurrency currency;
  final int expectVersion;
  final String id;
  final PriceMinor price;

  Map<String, Object?> toJson() => _$ServicePriceRowToJson(this);
}
