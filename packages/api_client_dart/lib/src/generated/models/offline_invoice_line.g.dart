// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_invoice_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineInvoiceLine _$OfflineInvoiceLineFromJson(Map<String, dynamic> json) =>
    OfflineInvoiceLine(
      quantity: (json['quantity'] as num).toInt(),
      serviceId: json['serviceId'] as String,
      unitPrice: json['unitPrice'] as String,
      discount: json['discount'] == null
          ? null
          : DiscountInput.fromJson(json['discount'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$OfflineInvoiceLineToJson(OfflineInvoiceLine instance) =>
    <String, dynamic>{
      'discount': ?instance.discount,
      'quantity': instance.quantity,
      'serviceId': instance.serviceId,
      'unitPrice': instance.unitPrice,
    };
