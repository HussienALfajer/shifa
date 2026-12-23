// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_service.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitService _$VisitServiceFromJson(Map<String, dynamic> json) => VisitService(
  addedByName: json['addedByName'] as String?,
  invoiceId: json['invoiceId'] as String,
  invoiceLineId: json['invoiceLineId'] as String,
  name: json['name'] as String,
  quantity: (json['quantity'] as num).toInt(),
  removable: json['removable'] as bool,
  serviceId: json['serviceId'] as String,
  price: json['price'] == null
      ? null
      : Money.fromJson(json['price'] as Map<String, dynamic>),
);

Map<String, dynamic> _$VisitServiceToJson(VisitService instance) =>
    <String, dynamic>{
      'addedByName': instance.addedByName,
      'invoiceId': instance.invoiceId,
      'invoiceLineId': instance.invoiceLineId,
      'name': instance.name,
      'price': ?instance.price,
      'quantity': instance.quantity,
      'removable': instance.removable,
      'serviceId': instance.serviceId,
    };
