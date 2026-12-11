// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_branch_currencies_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingBranchCurrenciesInput _$BillingBranchCurrenciesInputFromJson(
  Map<String, dynamic> json,
) => BillingBranchCurrenciesInput(
  branchId: json['branchId'] as String,
  enabled: (json['enabled'] as List<dynamic>)
      .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
      .toList(),
);

Map<String, dynamic> _$BillingBranchCurrenciesInputToJson(
  BillingBranchCurrenciesInput instance,
) => <String, dynamic>{
  'branchId': instance.branchId,
  'enabled': instance.enabled,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
