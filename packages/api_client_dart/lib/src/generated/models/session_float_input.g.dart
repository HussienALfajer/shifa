// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_float_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionFloatInput _$SessionFloatInputFromJson(Map<String, dynamic> json) =>
    SessionFloatInput(
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      minor: json['minor'] as AmountMinor,
    );

Map<String, dynamic> _$SessionFloatInputToJson(SessionFloatInput instance) =>
    <String, dynamic>{'currency': instance.currency, 'minor': instance.minor};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
