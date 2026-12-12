// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'money.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Money _$MoneyFromJson(Map<String, dynamic> json) => Money(
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  minor: json['minor'] as MinorUnits,
);

Map<String, dynamic> _$MoneyToJson(Money instance) => <String, dynamic>{
  'currency': instance.currency,
  'minor': instance.minor,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
