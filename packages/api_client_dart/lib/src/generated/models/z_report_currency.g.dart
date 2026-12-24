// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'z_report_currency.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ZReportCurrency _$ZReportCurrencyFromJson(
  Map<String, dynamic> json,
) => ZReportCurrency(
  counted: Money.fromJson(json['counted'] as Map<String, dynamic>),
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  difference: Money.fromJson(json['difference'] as Map<String, dynamic>),
  doctorPayouts: Money.fromJson(json['doctorPayouts'] as Map<String, dynamic>),
  expected: Money.fromJson(json['expected'] as Map<String, dynamic>),
  expenses: Money.fromJson(json['expenses'] as Map<String, dynamic>),
  float: Money.fromJson(json['float'] as Map<String, dynamic>),
  floatAdjustments: Money.fromJson(
    json['floatAdjustments'] as Map<String, dynamic>,
  ),
  refunds: Money.fromJson(json['refunds'] as Map<String, dynamic>),
  safeDeposits: Money.fromJson(json['safeDeposits'] as Map<String, dynamic>),
  sales: Money.fromJson(json['sales'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ZReportCurrencyToJson(ZReportCurrency instance) =>
    <String, dynamic>{
      'counted': instance.counted,
      'currency': instance.currency,
      'difference': instance.difference,
      'doctorPayouts': instance.doctorPayouts,
      'expected': instance.expected,
      'expenses': instance.expenses,
      'float': instance.float,
      'floatAdjustments': instance.floatAdjustments,
      'refunds': instance.refunds,
      'safeDeposits': instance.safeDeposits,
      'sales': instance.sales,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
