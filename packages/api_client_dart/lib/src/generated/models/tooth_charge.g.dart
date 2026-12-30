// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_charge.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothCharge _$ToothChargeFromJson(Map<String, dynamic> json) => ToothCharge(
  count: (json['count'] as num?)?.toInt(),
  free: json['free'] as bool?,
  planItemId: json['planItemId'] as String?,
  serviceId: json['serviceId'] as String?,
);

Map<String, dynamic> _$ToothChargeToJson(ToothCharge instance) =>
    <String, dynamic>{
      'count': ?instance.count,
      'free': ?instance.free,
      'planItemId': ?instance.planItemId,
      'serviceId': ?instance.serviceId,
    };
