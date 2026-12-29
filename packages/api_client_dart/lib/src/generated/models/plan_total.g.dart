// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_total.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanTotal _$PlanTotalFromJson(Map<String, dynamic> json) => PlanTotal(
  accepted: Money.fromJson(json['accepted'] as Map<String, dynamic>),
  before: Money.fromJson(json['before'] as Map<String, dynamic>),
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  net: Money.fromJson(json['net'] as Map<String, dynamic>),
);

Map<String, dynamic> _$PlanTotalToJson(PlanTotal instance) => <String, dynamic>{
  'accepted': instance.accepted,
  'before': instance.before,
  'currency': instance.currency,
  'net': instance.net,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
