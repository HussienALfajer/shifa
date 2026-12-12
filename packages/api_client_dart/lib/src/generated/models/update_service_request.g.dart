// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_service_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateServiceRequest _$UpdateServiceRequestFromJson(
  Map<String, dynamic> json,
) => UpdateServiceRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  active: json['active'] as bool?,
  appointmentTypeIds: (json['appointmentTypeIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  branchPrices: (json['branchPrices'] as List<dynamic>?)
      ?.map((e) => ServiceBranchPrice.fromJson(e as Map<String, dynamic>))
      .toList(),
  code: json['code'] as String?,
  currency: $enumDecodeNullable(_$BillingCurrencyEnumMap, json['currency']),
  name: json['name'] as String?,
  price: json['price'] as PriceMinor?,
);

Map<String, dynamic> _$UpdateServiceRequestToJson(
  UpdateServiceRequest instance,
) => <String, dynamic>{
  'active': ?instance.active,
  'appointmentTypeIds': ?instance.appointmentTypeIds,
  'branchPrices': ?instance.branchPrices,
  'code': ?instance.code,
  'currency': ?instance.currency,
  'expectVersion': instance.expectVersion,
  'name': ?instance.name,
  'price': ?instance.price,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
