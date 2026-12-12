// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'branch_service.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BranchService _$BranchServiceFromJson(Map<String, dynamic> json) =>
    BranchService(
      appointmentTypeIds: (json['appointmentTypeIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      code: json['code'] as String?,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      id: json['id'] as String,
      name: json['name'] as String,
      price: Money.fromJson(json['price'] as Map<String, dynamic>),
      priceSource: $enumDecode(
        _$ServicePriceSourceEnumMap,
        json['priceSource'],
      ),
    );

Map<String, dynamic> _$BranchServiceToJson(BranchService instance) =>
    <String, dynamic>{
      'appointmentTypeIds': instance.appointmentTypeIds,
      'code': instance.code,
      'currency': instance.currency,
      'id': instance.id,
      'name': instance.name,
      'price': instance.price,
      'priceSource': instance.priceSource,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$ServicePriceSourceEnumMap = {
  ServicePriceSource.branch: 'branch',
  ServicePriceSource.clinic: 'clinic',
};
