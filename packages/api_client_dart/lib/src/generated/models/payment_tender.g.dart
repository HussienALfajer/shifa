// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payment_tender.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaymentTender _$PaymentTenderFromJson(Map<String, dynamic> json) =>
    PaymentTender(
      amount: json['amount'] as AmountMinor,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      nonCash: json['nonCash'] as bool?,
      override: json['override'] == null
          ? null
          : RateOverrideInput.fromJson(
              json['override'] as Map<String, dynamic>,
            ),
      reference: json['reference'] as String?,
    );

Map<String, dynamic> _$PaymentTenderToJson(PaymentTender instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'currency': instance.currency,
      'nonCash': ?instance.nonCash,
      'override': ?instance.override,
      'reference': ?instance.reference,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
