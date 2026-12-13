// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt_allocation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceiptAllocation _$ReceiptAllocationFromJson(Map<String, dynamic> json) =>
    ReceiptAllocation(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      invoiceId: json['invoiceId'] as String,
      lineId: json['lineId'] as String,
    );

Map<String, dynamic> _$ReceiptAllocationToJson(ReceiptAllocation instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'invoiceId': instance.invoiceId,
      'lineId': instance.lineId,
    };
