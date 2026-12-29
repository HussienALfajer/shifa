// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'currency_plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CurrencyPlan _$CurrencyPlanFromJson(Map<String, dynamic> json) => CurrencyPlan(
  branchId: json['branchId'] as String,
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  fileNumber: (json['fileNumber'] as num).toInt(),
  planId: json['planId'] as String,
  planName: json['planName'] as String,
);

Map<String, dynamic> _$CurrencyPlanToJson(CurrencyPlan instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'currency': instance.currency,
      'fileNumber': instance.fileNumber,
      'planId': instance.planId,
      'planName': instance.planName,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
