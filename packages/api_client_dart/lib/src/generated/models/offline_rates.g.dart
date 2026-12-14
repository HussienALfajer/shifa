// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_rates.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineRates _$OfflineRatesFromJson(Map<String, dynamic> json) => OfflineRates(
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
  syncedAt: DateTime.parse(json['syncedAt'] as String),
);

Map<String, dynamic> _$OfflineRatesToJson(OfflineRates instance) =>
    <String, dynamic>{
      'base': instance.baseValue,
      'branchId': instance.branchId,
      'enabled': instance.enabled,
      'next': instance.next,
      'rates': instance.rates,
      'serverTime': instance.serverTime.toIso8601String(),
      'staleHours': instance.staleHours,
      'syncedAt': instance.syncedAt.toIso8601String(),
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
