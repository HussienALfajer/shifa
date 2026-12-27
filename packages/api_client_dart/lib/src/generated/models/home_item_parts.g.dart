// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_item_parts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeItemParts _$HomeItemPartsFromJson(Map<String, dynamic> json) =>
    HomeItemParts(
      addenda: (json['addenda'] as num?)?.toInt(),
      currencies: (json['currencies'] as List<dynamic>?)
          ?.map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
          .toList(),
      overdue: (json['overdue'] as num?)?.toInt(),
    );

Map<String, dynamic> _$HomeItemPartsToJson(HomeItemParts instance) =>
    <String, dynamic>{
      'addenda': ?instance.addenda,
      'currencies': ?instance.currencies,
      'overdue': ?instance.overdue,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
