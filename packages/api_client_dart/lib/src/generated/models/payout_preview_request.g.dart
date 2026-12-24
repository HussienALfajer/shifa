// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payout_preview_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayoutPreviewRequest _$PayoutPreviewRequestFromJson(
  Map<String, dynamic> json,
) => PayoutPreviewRequest(
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  source: $enumDecode(_$PayoutSourceEnumMap, json['source']),
  all: json['all'] as bool?,
  amount: json['amount'] as String?,
);

Map<String, dynamic> _$PayoutPreviewRequestToJson(
  PayoutPreviewRequest instance,
) => <String, dynamic>{
  'all': ?instance.all,
  'amount': ?instance.amount,
  'currency': instance.currency,
  'source': instance.source,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$PayoutSourceEnumMap = {
  PayoutSource.drawer: 'drawer',
  PayoutSource.outside: 'outside',
};
