// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_cash_unit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingCashUnit _$BillingCashUnitFromJson(Map<String, dynamic> json) =>
    BillingCashUnit(
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      notes: (json['notes'] as List<dynamic>).map((e) => e as String).toList(),
      unit: json['unit'] as String,
    );

Map<String, dynamic> _$BillingCashUnitToJson(BillingCashUnit instance) =>
    <String, dynamic>{
      'currency': instance.currency,
      'notes': instance.notes,
      'unit': instance.unit,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
