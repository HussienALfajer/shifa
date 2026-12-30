// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'review_price.dart';

part 'review_prices.g.dart';

@JsonSerializable()
class ReviewPrices {
  const ReviewPrices({required this.items});

  factory ReviewPrices.fromJson(Map<String, Object?> json) =>
      _$ReviewPricesFromJson(json);

  final List<ReviewPrice> items;

  Map<String, Object?> toJson() => _$ReviewPricesToJson(this);
}
