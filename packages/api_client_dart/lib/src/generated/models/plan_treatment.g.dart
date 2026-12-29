// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_treatment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanTreatment _$PlanTreatmentFromJson(Map<String, dynamic> json) =>
    PlanTreatment(
      dental: ServiceDental.fromJson(json['dental'] as Map<String, dynamic>),
      name: json['name'] as String,
      serviceId: json['serviceId'] as String,
      price: json['price'] == null
          ? null
          : Money.fromJson(json['price'] as Map<String, dynamic>),
      priceSource: $enumDecodeNullable(
        _$ServicePriceSourceEnumMap,
        json['priceSource'],
      ),
    );

Map<String, dynamic> _$PlanTreatmentToJson(PlanTreatment instance) =>
    <String, dynamic>{
      'dental': instance.dental,
      'name': instance.name,
      'price': ?instance.price,
      'priceSource': ?instance.priceSource,
      'serviceId': instance.serviceId,
    };

const _$ServicePriceSourceEnumMap = {
  ServicePriceSource.branch: 'branch',
  ServicePriceSource.clinic: 'clinic',
};
