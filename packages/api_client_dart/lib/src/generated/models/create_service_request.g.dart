// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_service_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateServiceRequest _$CreateServiceRequestFromJson(
  Map<String, dynamic> json,
) => CreateServiceRequest(
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  name: json['name'] as String,
  price: json['price'] as PriceMinor,
  active: json['active'] as bool?,
  appointmentTypeIds: (json['appointmentTypeIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  branchPrices: (json['branchPrices'] as List<dynamic>?)
      ?.map((e) => ServiceBranchPrice.fromJson(e as Map<String, dynamic>))
      .toList(),
  code: json['code'] as String?,
);

Map<String, dynamic> _$CreateServiceRequestToJson(
  CreateServiceRequest instance,
) => <String, dynamic>{
  'active': ?instance.active,
  'appointmentTypeIds': ?instance.appointmentTypeIds,
  'branchPrices': ?instance.branchPrices,
  'code': ?instance.code,
  'currency': instance.currency,
  'name': instance.name,
  'price': instance.price,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
