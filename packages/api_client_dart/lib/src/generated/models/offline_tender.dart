// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'offline_tender.g.dart';

@JsonSerializable()
class OfflineTender {
  const OfflineTender({required this.amount, required this.currency});

  factory OfflineTender.fromJson(Map<String, Object?> json) =>
      _$OfflineTenderFromJson(json);

  final String amount;
  final BillingCurrency currency;

  Map<String, Object?> toJson() => _$OfflineTenderToJson(this);
}
