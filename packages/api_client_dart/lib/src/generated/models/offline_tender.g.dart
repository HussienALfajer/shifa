// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_tender.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineTender _$OfflineTenderFromJson(Map<String, dynamic> json) =>
    OfflineTender(
      amount: json['amount'] as String,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
    );

Map<String, dynamic> _$OfflineTenderToJson(OfflineTender instance) =>
    <String, dynamic>{'amount': instance.amount, 'currency': instance.currency};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
