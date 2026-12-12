// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_currency_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceCurrencyRequest _$InvoiceCurrencyRequestFromJson(
  Map<String, dynamic> json,
) => InvoiceCurrencyRequest(
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  expectVersion: (json['expectVersion'] as num).toInt(),
);

Map<String, dynamic> _$InvoiceCurrencyRequestToJson(
  InvoiceCurrencyRequest instance,
) => <String, dynamic>{
  'currency': instance.currency,
  'expectVersion': instance.expectVersion,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
