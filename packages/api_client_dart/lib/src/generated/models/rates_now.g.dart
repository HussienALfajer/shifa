// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rates_now.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RatesNow _$RatesNowFromJson(Map<String, dynamic> json) => RatesNow(
  baseValue: $enumDecode(_$BillingCurrencyEnumMap, json['base']),
  branchId: json['branchId'] as String,
  enabled: (json['enabled'] as List<dynamic>)
      .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
      .toList(),
  next: (json['next'] as List<dynamic>)
      .map((e) => BillingRate.fromJson(e as Map<String, dynamic>))
      .toList(),
  rates: (json['rates'] as List<dynamic>)
      .map((e) => RateNow.fromJson(e as Map<String, dynamic>))
      .toList(),
  serverTime: DateTime.parse(json['serverTime'] as String),
  staleHours: (json['staleHours'] as num).toInt(),
);

Map<String, dynamic> _$RatesNowToJson(RatesNow instance) => <String, dynamic>{
  'base': instance.baseValue,
  'branchId': instance.branchId,
  'enabled': instance.enabled,
  'next': instance.next,
  'rates': instance.rates,
  'serverTime': instance.serverTime.toIso8601String(),
  'staleHours': instance.staleHours,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
