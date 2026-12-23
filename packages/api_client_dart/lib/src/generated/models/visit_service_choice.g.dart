// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_service_choice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitServiceChoice _$VisitServiceChoiceFromJson(Map<String, dynamic> json) =>
    VisitServiceChoice(
      code: json['code'] as String?,
      name: json['name'] as String,
      serviceId: json['serviceId'] as String,
      price: json['price'] == null
          ? null
          : Money.fromJson(json['price'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$VisitServiceChoiceToJson(VisitServiceChoice instance) =>
    <String, dynamic>{
      'code': instance.code,
      'name': instance.name,
      'price': ?instance.price,
      'serviceId': instance.serviceId,
    };
