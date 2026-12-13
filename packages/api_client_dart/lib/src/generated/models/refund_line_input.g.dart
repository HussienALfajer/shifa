// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refund_line_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefundLineInput _$RefundLineInputFromJson(Map<String, dynamic> json) =>
    RefundLineInput(
      amount: json['amount'] as String,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
    );

Map<String, dynamic> _$RefundLineInputToJson(RefundLineInput instance) =>
    <String, dynamic>{'amount': instance.amount, 'currency': instance.currency};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
