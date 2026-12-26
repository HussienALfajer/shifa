// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'safe_deposit_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SafeDepositRequest _$SafeDepositRequestFromJson(Map<String, dynamic> json) =>
    SafeDepositRequest(
      amount: json['amount'] as AmountMinor,
      commandId: json['commandId'] as String,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      note: json['note'] as String?,
    );

Map<String, dynamic> _$SafeDepositRequestToJson(SafeDepositRequest instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'commandId': instance.commandId,
      'currency': instance.currency,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'note': ?instance.note,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
