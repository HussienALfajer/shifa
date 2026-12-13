// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refund_cap.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefundCap _$RefundCapFromJson(Map<String, dynamic> json) => RefundCap(
  baseValue: Money.fromJson(json['base'] as Map<String, dynamic>),
  perCurrency: (json['perCurrency'] as List<dynamic>)
      .map((e) => Money.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$RefundCapToJson(RefundCap instance) => <String, dynamic>{
  'base': instance.baseValue,
  'perCurrency': instance.perCurrency,
};
