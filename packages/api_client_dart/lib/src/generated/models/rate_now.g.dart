// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rate_now.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RateNow _$RateNowFromJson(Map<String, dynamic> json) => RateNow(
  clinicRate: json['clinicRate'] == null
      ? null
      : BillingRate.fromJson(json['clinicRate'] as Map<String, dynamic>),
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  current: json['current'] == null
      ? null
      : BillingRate.fromJson(json['current'] as Map<String, dynamic>),
  lastRateBeforeToday: json['lastRateBeforeToday'] == null
      ? null
      : BillingRate.fromJson(
          json['lastRateBeforeToday'] as Map<String, dynamic>,
        ),
  state: $enumDecode(_$RateStateEnumMap, json['state']),
);

Map<String, dynamic> _$RateNowToJson(RateNow instance) => <String, dynamic>{
  'clinicRate': instance.clinicRate,
  'currency': instance.currency,
  'current': instance.current,
  'lastRateBeforeToday': instance.lastRateBeforeToday,
  'state': instance.state,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$RateStateEnumMap = {
  RateState.fresh: 'fresh',
  RateState.stale: 'stale',
  RateState.noneToday: 'none_today',
};
