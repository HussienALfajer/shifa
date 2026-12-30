// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_account_part.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanAccountPart _$PlanAccountPartFromJson(Map<String, dynamic> json) =>
    PlanAccountPart(
      agreed: Money.fromJson(json['agreed'] as Map<String, dynamic>),
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      done: Money.fromJson(json['done'] as Map<String, dynamic>),
      invoiced: Money.fromJson(json['invoiced'] as Map<String, dynamic>),
      left: Money.fromJson(json['left'] as Map<String, dynamic>),
      overdue: json['overdue'] == null
          ? null
          : OverdueAmount.fromJson(json['overdue'] as Map<String, dynamic>),
      paid: Money.fromJson(json['paid'] as Map<String, dynamic>),
      prepaid: Money.fromJson(json['prepaid'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PlanAccountPartToJson(PlanAccountPart instance) =>
    <String, dynamic>{
      'agreed': instance.agreed,
      'currency': instance.currency,
      'done': instance.done,
      'invoiced': instance.invoiced,
      'left': instance.left,
      'overdue': instance.overdue,
      'paid': instance.paid,
      'prepaid': instance.prepaid,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
