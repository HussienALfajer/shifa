// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_copy_total.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanCopyTotal _$PlanCopyTotalFromJson(Map<String, dynamic> json) =>
    PlanCopyTotal(
      accepted: Money.fromJson(json['accepted'] as Map<String, dynamic>),
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      net: Money.fromJson(json['net'] as Map<String, dynamic>),
      waiting: Money.fromJson(json['waiting'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PlanCopyTotalToJson(PlanCopyTotal instance) =>
    <String, dynamic>{
      'accepted': instance.accepted,
      'currency': instance.currency,
      'net': instance.net,
      'waiting': instance.waiting,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
