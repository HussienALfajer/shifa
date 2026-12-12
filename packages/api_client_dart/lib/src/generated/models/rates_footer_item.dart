// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'rates_footer_item.g.dart';

@JsonSerializable()
class RatesFooterItem {
  const RatesFooterItem({
    required this.at,
    required this.currency,
    required this.give,
    required this.receive,
  });

  factory RatesFooterItem.fromJson(Map<String, Object?> json) =>
      _$RatesFooterItemFromJson(json);

  final DateTime at;
  final BillingCurrency currency;
  final String give;
  final String receive;

  Map<String, Object?> toJson() => _$RatesFooterItemToJson(this);
}
