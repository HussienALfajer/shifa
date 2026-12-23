// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_line_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceLineInput _$InvoiceLineInputFromJson(Map<String, dynamic> json) =>
    InvoiceLineInput(
      quantity: (json['quantity'] as num).toInt(),
      serviceId: json['serviceId'] as String,
      discount: json['discount'] == null
          ? null
          : DiscountInput.fromJson(json['discount'] as Map<String, dynamic>),
      id: json['id'] as String?,
      labCost: json['labCost'] as AmountMinor?,
      source: $enumDecodeNullable(_$InvoiceLineSourceEnumMap, json['source']),
    );

Map<String, dynamic> _$InvoiceLineInputToJson(InvoiceLineInput instance) =>
    <String, dynamic>{
      'discount': ?instance.discount,
      'id': ?instance.id,
      'labCost': ?instance.labCost,
      'quantity': instance.quantity,
      'serviceId': instance.serviceId,
      'source': ?instance.source,
    };

const _$InvoiceLineSourceEnumMap = {
  InvoiceLineSource.appointmentType: 'appointment_type',
  InvoiceLineSource.priceList: 'price_list',
  InvoiceLineSource.frequent: 'frequent',
  InvoiceLineSource.visit: 'visit',
};
