// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_discount.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceDiscount _$InvoiceDiscountFromJson(Map<String, dynamic> json) =>
    InvoiceDiscount(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      kind: $enumDecode(_$DiscountKindEnumMap, json['kind']),
      value: json['value'] as String,
    );

Map<String, dynamic> _$InvoiceDiscountToJson(InvoiceDiscount instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'kind': instance.kind,
      'value': instance.value,
    };

const _$DiscountKindEnumMap = {
  DiscountKind.amount: 'amount',
  DiscountKind.percent: 'percent',
};
