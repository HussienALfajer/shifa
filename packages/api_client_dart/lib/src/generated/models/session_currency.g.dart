// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_currency.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionCurrency _$SessionCurrencyFromJson(
  Map<String, dynamic> json,
) => SessionCurrency(
  counted: json['counted'] == null
      ? null
      : Money.fromJson(json['counted'] as Map<String, dynamic>),
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  doctorPayouts: Money.fromJson(json['doctorPayouts'] as Map<String, dynamic>),
  expenses: Money.fromJson(json['expenses'] as Map<String, dynamic>),
  float: Money.fromJson(json['float'] as Map<String, dynamic>),
  floatAdjustments: Money.fromJson(
    json['floatAdjustments'] as Map<String, dynamic>,
  ),
  safeDeposits: Money.fromJson(json['safeDeposits'] as Map<String, dynamic>),
  difference: json['difference'] == null
      ? null
      : Money.fromJson(json['difference'] as Map<String, dynamic>),
  expected: json['expected'] == null
      ? null
      : Money.fromJson(json['expected'] as Map<String, dynamic>),
  lateValue: json['late'] == null
      ? null
      : SessionLateCash.fromJson(json['late'] as Map<String, dynamic>),
  lateCounted: json['lateCounted'] == null
      ? null
      : SessionLateCash.fromJson(json['lateCounted'] as Map<String, dynamic>),
  overThreshold: json['overThreshold'] as bool?,
  refundCount: (json['refundCount'] as num?)?.toInt(),
  refunds: json['refunds'] == null
      ? null
      : Money.fromJson(json['refunds'] as Map<String, dynamic>),
  saleCount: (json['saleCount'] as num?)?.toInt(),
  sales: json['sales'] == null
      ? null
      : Money.fromJson(json['sales'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SessionCurrencyToJson(SessionCurrency instance) =>
    <String, dynamic>{
      'counted': instance.counted,
      'currency': instance.currency,
      'difference': ?instance.difference,
      'doctorPayouts': instance.doctorPayouts,
      'expected': ?instance.expected,
      'expenses': instance.expenses,
      'float': instance.float,
      'floatAdjustments': instance.floatAdjustments,
      'late': ?instance.lateValue,
      'lateCounted': ?instance.lateCounted,
      'overThreshold': ?instance.overThreshold,
      'refundCount': ?instance.refundCount,
      'refunds': ?instance.refunds,
      'safeDeposits': instance.safeDeposits,
      'saleCount': ?instance.saleCount,
      'sales': ?instance.sales,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
