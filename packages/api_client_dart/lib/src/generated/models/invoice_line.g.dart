// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceLine _$InvoiceLineFromJson(Map<String, dynamic> json) => InvoiceLine(
  addedByMemberId: json['addedByMemberId'] as String?,
  converted: json['converted'] == null
      ? null
      : InvoiceLineConverted.fromJson(
          json['converted'] as Map<String, dynamic>,
        ),
  discount: json['discount'] == null
      ? null
      : InvoiceDiscount.fromJson(json['discount'] as Map<String, dynamic>),
  doctorMemberId: json['doctorMemberId'] as String,
  id: json['id'] as String,
  labCost: json['labCost'] == null
      ? null
      : Money.fromJson(json['labCost'] as Map<String, dynamic>),
  name: json['name'] as String,
  priceSource: $enumDecode(_$LinePriceSourceEnumMap, json['priceSource']),
  quantity: (json['quantity'] as num).toInt(),
  serviceId: json['serviceId'] as String,
  source: $enumDecode(_$InvoiceLineSourceEnumMap, json['source']),
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
  total: Money.fromJson(json['total'] as Map<String, dynamic>),
  treatment: $enumDecodeNullable(_$LineTreatmentEnumMap, json['treatment']),
  unitPrice: Money.fromJson(json['unitPrice'] as Map<String, dynamic>),
);

Map<String, dynamic> _$InvoiceLineToJson(InvoiceLine instance) =>
    <String, dynamic>{
      'addedByMemberId': instance.addedByMemberId,
      'converted': instance.converted,
      'discount': instance.discount,
      'doctorMemberId': instance.doctorMemberId,
      'id': instance.id,
      'labCost': instance.labCost,
      'name': instance.name,
      'priceSource': instance.priceSource,
      'quantity': instance.quantity,
      'serviceId': instance.serviceId,
      'source': instance.source,
      'teeth': instance.teeth,
      'total': instance.total,
      'treatment': instance.treatment,
      'unitPrice': instance.unitPrice,
    };

const _$LinePriceSourceEnumMap = {
  LinePriceSource.branch: 'branch',
  LinePriceSource.clinic: 'clinic',
};

const _$InvoiceLineSourceEnumMap = {
  InvoiceLineSource.appointmentType: 'appointment_type',
  InvoiceLineSource.priceList: 'price_list',
  InvoiceLineSource.frequent: 'frequent',
  InvoiceLineSource.visit: 'visit',
};

const _$LineTreatmentEnumMap = {
  LineTreatment.plan: 'plan',
  LineTreatment.chair: 'chair',
};
