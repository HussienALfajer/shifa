// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_detail.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServiceDetail _$ServiceDetailFromJson(Map<String, dynamic> json) =>
    ServiceDetail(
      active: json['active'] as bool,
      appointmentTypeIds: (json['appointmentTypeIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      branchPrices: (json['branchPrices'] as List<dynamic>)
          .map((e) => ServiceBranchPrice.fromJson(e as Map<String, dynamic>))
          .toList(),
      code: json['code'] as String?,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      dental: json['dental'] == null
          ? null
          : ServiceDental.fromJson(json['dental'] as Map<String, dynamic>),
      draftsAffected: (json['draftsAffected'] as num).toInt(),
      history: (json['history'] as List<dynamic>)
          .map((e) => ServiceChange.fromJson(e as Map<String, dynamic>))
          .toList(),
      id: json['id'] as String,
      name: json['name'] as String,
      price: json['price'] == null
          ? null
          : Money.fromJson(json['price'] as Map<String, dynamic>),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      updatedByName: json['updatedByName'] as String?,
      usedCount: (json['usedCount'] as num).toInt(),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$ServiceDetailToJson(ServiceDetail instance) =>
    <String, dynamic>{
      'active': instance.active,
      'appointmentTypeIds': instance.appointmentTypeIds,
      'branchPrices': instance.branchPrices,
      'code': instance.code,
      'currency': instance.currency,
      'dental': instance.dental,
      'draftsAffected': instance.draftsAffected,
      'history': instance.history,
      'id': instance.id,
      'name': instance.name,
      'price': instance.price,
      'updatedAt': instance.updatedAt.toIso8601String(),
      'updatedByName': instance.updatedByName,
      'usedCount': instance.usedCount,
      'version': instance.version,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
