// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Plan _$PlanFromJson(Map<String, dynamic> json) => Plan(
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  downPayment: PlanDownPayment.fromJson(
    json['downPayment'] as Map<String, dynamic>,
  ),
  id: json['id'] as String,
  installments: (json['installments'] as List<dynamic>)
      .map((e) => Installment.fromJson(e as Map<String, dynamic>))
      .toList(),
  reminders: PlanReminders.fromJson(json['reminders'] as Map<String, dynamic>),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$PlanToJson(Plan instance) => <String, dynamic>{
  'currency': instance.currency,
  'downPayment': instance.downPayment,
  'id': instance.id,
  'installments': instance.installments,
  'reminders': instance.reminders,
  'version': instance.version,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
