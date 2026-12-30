// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_price.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewPrice _$ReviewPriceFromJson(Map<String, dynamic> json) => ReviewPrice(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  count: (json['count'] as num).toInt(),
  name: json['name'] as String,
  serviceId: json['serviceId'] as String,
);

Map<String, dynamic> _$ReviewPriceToJson(ReviewPrice instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'count': instance.count,
      'name': instance.name,
      'serviceId': instance.serviceId,
    };
