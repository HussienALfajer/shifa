// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_total_discount.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanTotalDiscount _$PlanTotalDiscountFromJson(Map<String, dynamic> json) =>
    PlanTotalDiscount(
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      kind: $enumDecode(_$DiscountKindEnumMap, json['kind']),
      value: json['value'] as String,
    );

Map<String, dynamic> _$PlanTotalDiscountToJson(PlanTotalDiscount instance) =>
    <String, dynamic>{
      'currency': instance.currency,
      'kind': instance.kind,
      'value': instance.value,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$DiscountKindEnumMap = {
  DiscountKind.amount: 'amount',
  DiscountKind.percent: 'percent',
};
