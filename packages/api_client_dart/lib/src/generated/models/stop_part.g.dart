// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_part.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopPart _$StopPartFromJson(Map<String, dynamic> json) => StopPart(
  after: Money.fromJson(json['after'] as Map<String, dynamic>),
  before: Money.fromJson(json['before'] as Map<String, dynamic>),
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  excess: Money.fromJson(json['excess'] as Map<String, dynamic>),
  left: Money.fromJson(json['left'] as Map<String, dynamic>),
  paid: Money.fromJson(json['paid'] as Map<String, dynamic>),
  reduction: Money.fromJson(json['reduction'] as Map<String, dynamic>),
);

Map<String, dynamic> _$StopPartToJson(StopPart instance) => <String, dynamic>{
  'after': instance.after,
  'before': instance.before,
  'currency': instance.currency,
  'excess': instance.excess,
  'left': instance.left,
  'paid': instance.paid,
  'reduction': instance.reduction,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
