// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'count_currency_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CountCurrencyInput _$CountCurrencyInputFromJson(Map<String, dynamic> json) =>
    CountCurrencyInput(
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      amount: json['amount'] as AmountMinor?,
      notes: (json['notes'] as List<dynamic>?)
          ?.map((e) => CountNoteInput.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$CountCurrencyInputToJson(CountCurrencyInput instance) =>
    <String, dynamic>{
      'amount': ?instance.amount,
      'currency': instance.currency,
      'notes': ?instance.notes,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
