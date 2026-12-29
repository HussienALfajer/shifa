// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper_total.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaperTotal _$PaperTotalFromJson(Map<String, dynamic> json) => PaperTotal(
  before: Money.fromJson(json['before'] as Map<String, dynamic>),
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  net: Money.fromJson(json['net'] as Map<String, dynamic>),
);

Map<String, dynamic> _$PaperTotalToJson(PaperTotal instance) =>
    <String, dynamic>{
      'before': instance.before,
      'currency': instance.currency,
      'net': instance.net,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
