// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_saved.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServiceSaved _$ServiceSavedFromJson(Map<String, dynamic> json) => ServiceSaved(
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
  id: json['id'] as String,
  moved: (json['moved'] as List<dynamic>)
      .map((e) => ServiceTypeMoved.fromJson(e as Map<String, dynamic>))
      .toList(),
  name: json['name'] as String,
  price: json['price'] == null
      ? null
      : Money.fromJson(json['price'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
  updatedByName: json['updatedByName'] as String?,
  usedCount: (json['usedCount'] as num).toInt(),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$ServiceSavedToJson(ServiceSaved instance) =>
    <String, dynamic>{
      'active': instance.active,
      'appointmentTypeIds': instance.appointmentTypeIds,
      'branchPrices': instance.branchPrices,
      'code': instance.code,
      'currency': instance.currency,
      'dental': instance.dental,
      'id': instance.id,
      'moved': instance.moved,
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
