// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'review_price.g.dart';

@JsonSerializable()
class ReviewPrice {
  const ReviewPrice({
    required this.amount,
    required this.count,
    required this.name,
    required this.serviceId,
  });

  factory ReviewPrice.fromJson(Map<String, Object?> json) =>
      _$ReviewPriceFromJson(json);

  final Money amount;
  final int count;
  final String name;
  final String serviceId;

  Map<String, Object?> toJson() => _$ReviewPriceToJson(this);
}
