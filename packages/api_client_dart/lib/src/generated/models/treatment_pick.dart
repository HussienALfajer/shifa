// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'price_minor.dart';

part 'treatment_pick.g.dart';

@JsonSerializable()
class TreatmentPick {
  const TreatmentPick({
    required this.currency,
    required this.price,
    required this.readyKey,
  });

  factory TreatmentPick.fromJson(Map<String, Object?> json) =>
      _$TreatmentPickFromJson(json);

  final BillingCurrency currency;
  @JsonKey(includeIfNull: true)
  final PriceMinor? price;
  final String readyKey;

  Map<String, Object?> toJson() => _$TreatmentPickToJson(this);
}
