// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'safe_deposit_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SafeDepositRequest _$SafeDepositRequestFromJson(Map<String, dynamic> json) =>
    SafeDepositRequest(
      amount: json['amount'] as AmountMinor,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      note: json['note'] as String?,
    );

Map<String, dynamic> _$SafeDepositRequestToJson(SafeDepositRequest instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'currency': instance.currency,
      'note': ?instance.note,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
