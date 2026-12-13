// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt_print_converted.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceiptPrintConverted _$ReceiptPrintConvertedFromJson(
  Map<String, dynamic> json,
) => ReceiptPrintConverted(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  rate: json['rate'] as String,
);

Map<String, dynamic> _$ReceiptPrintConvertedToJson(
  ReceiptPrintConverted instance,
) => <String, dynamic>{'amount': instance.amount, 'rate': instance.rate};
