// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_print_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoicePrintLine _$InvoicePrintLineFromJson(Map<String, dynamic> json) =>
    InvoicePrintLine(
      discount: json['discount'] == null
          ? null
          : Money.fromJson(json['discount'] as Map<String, dynamic>),
      name: json['name'] as String,
      quantity: (json['quantity'] as num).toInt(),
      total: Money.fromJson(json['total'] as Map<String, dynamic>),
      unitPrice: Money.fromJson(json['unitPrice'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$InvoicePrintLineToJson(InvoicePrintLine instance) =>
    <String, dynamic>{
      'discount': instance.discount,
      'name': instance.name,
      'quantity': instance.quantity,
      'total': instance.total,
      'unitPrice': instance.unitPrice,
    };
