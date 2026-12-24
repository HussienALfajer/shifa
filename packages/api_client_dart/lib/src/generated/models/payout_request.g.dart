// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payout_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayoutRequest _$PayoutRequestFromJson(Map<String, dynamic> json) =>
    PayoutRequest(
      amount: json['amount'] as String,
      commandId: json['commandId'] as String,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      expectVersion: (json['expectVersion'] as num).toInt(),
      rateId: json['rateId'] as String?,
      source: $enumDecode(_$PayoutSourceEnumMap, json['source']),
      note: json['note'] as String?,
    );

Map<String, dynamic> _$PayoutRequestToJson(PayoutRequest instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'commandId': instance.commandId,
      'currency': instance.currency,
      'expectVersion': instance.expectVersion,
      'note': ?instance.note,
      'rateId': instance.rateId,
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
