// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refund_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefundResult _$RefundResultFromJson(Map<String, dynamic> json) => RefundResult(
  invoice: json['invoice'] == null
      ? null
      : Invoice.fromJson(json['invoice'] as Map<String, dynamic>),
  receipt: Receipt.fromJson(json['receipt'] as Map<String, dynamic>),
);

Map<String, dynamic> _$RefundResultToJson(RefundResult instance) =>
    <String, dynamic>{'invoice': instance.invoice, 'receipt': instance.receipt};
