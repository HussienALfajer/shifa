// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'home_item_parts.g.dart';

@JsonSerializable()
class HomeItemParts {
  const HomeItemParts({this.addenda, this.currencies, this.overdue});

  factory HomeItemParts.fromJson(Map<String, Object?> json) =>
      _$HomeItemPartsFromJson(json);

  @JsonKey(includeIfNull: false)
  final int? addenda;
  @JsonKey(includeIfNull: false)
  final List<BillingCurrency>? currencies;
  @JsonKey(includeIfNull: false)
  final int? overdue;

  Map<String, Object?> toJson() => _$HomeItemPartsToJson(this);
}
