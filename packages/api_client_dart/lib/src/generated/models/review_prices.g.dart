// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_prices.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewPrices _$ReviewPricesFromJson(Map<String, dynamic> json) => ReviewPrices(
  items: (json['items'] as List<dynamic>)
      .map((e) => ReviewPrice.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ReviewPricesToJson(ReviewPrices instance) =>
    <String, dynamic>{'items': instance.items};
