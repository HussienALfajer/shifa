// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt_print_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceiptPrintItem _$ReceiptPrintItemFromJson(Map<String, dynamic> json) =>
    ReceiptPrintItem(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      converted: json['converted'] == null
          ? null
          : ReceiptPrintConverted.fromJson(
              json['converted'] as Map<String, dynamic>,
            ),
      name: json['name'] as String,
    );

Map<String, dynamic> _$ReceiptPrintItemToJson(ReceiptPrintItem instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'converted': instance.converted,
      'name': instance.name,
    };
