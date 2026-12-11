// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_branch_currencies.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingBranchCurrencies _$BillingBranchCurrenciesFromJson(
  Map<String, dynamic> json,
) => BillingBranchCurrencies(
  branchId: json['branchId'] as String,
  enabled: (json['enabled'] as List<dynamic>)
      .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
      .toList(),
  lockedOn: (json['lockedOn'] as List<dynamic>)
      .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
      .toList(),
);

Map<String, dynamic> _$BillingBranchCurrenciesToJson(
  BillingBranchCurrencies instance,
) => <String, dynamic>{
  'branchId': instance.branchId,
  'enabled': instance.enabled,
  'lockedOn': instance.lockedOn,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
