// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rates_footer_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RatesFooterItem _$RatesFooterItemFromJson(Map<String, dynamic> json) =>
    RatesFooterItem(
      at: DateTime.parse(json['at'] as String),
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      give: json['give'] as String,
      receive: json['receive'] as String,
    );

Map<String, dynamic> _$RatesFooterItemToJson(RatesFooterItem instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'currency': instance.currency,
      'give': instance.give,
      'receive': instance.receive,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
