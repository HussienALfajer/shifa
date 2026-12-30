// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_charge_option.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothChargeOption _$ToothChargeOptionFromJson(Map<String, dynamic> json) =>
    ToothChargeOption(
      accepted: json['accepted'] as bool?,
      count: (json['count'] as num).toInt(),
      inAgreement: json['inAgreement'] as bool,
      name: json['name'] as String,
      planItemId: json['planItemId'] as String?,
      planName: json['planName'] as String?,
      planned: (json['planned'] as num?)?.toInt(),
      serviceId: json['serviceId'] as String,
      teeth: (json['teeth'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
      amount: json['amount'] == null
          ? null
          : Money.fromJson(json['amount'] as Map<String, dynamic>),
      unitPrice: json['unitPrice'] == null
          ? null
          : Money.fromJson(json['unitPrice'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$ToothChargeOptionToJson(ToothChargeOption instance) =>
    <String, dynamic>{
      'accepted': instance.accepted,
      'amount': ?instance.amount,
      'count': instance.count,
      'inAgreement': instance.inAgreement,
      'name': instance.name,
      'planItemId': instance.planItemId,
      'planName': instance.planName,
      'planned': instance.planned,
      'serviceId': instance.serviceId,
      'teeth': instance.teeth,
      'unitPrice': ?instance.unitPrice,
    };
