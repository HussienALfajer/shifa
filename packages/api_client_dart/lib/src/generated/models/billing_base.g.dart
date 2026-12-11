// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_base.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingBase _$BillingBaseFromJson(Map<String, dynamic> json) => BillingBase(
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  firstPostingAt: json['firstPostingAt'] == null
      ? null
      : DateTime.parse(json['firstPostingAt'] as String),
  locked: json['locked'] as bool,
);

Map<String, dynamic> _$BillingBaseToJson(BillingBase instance) =>
    <String, dynamic>{
      'currency': instance.currency,
      'firstPostingAt': instance.firstPostingAt?.toIso8601String(),
      'locked': instance.locked,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
