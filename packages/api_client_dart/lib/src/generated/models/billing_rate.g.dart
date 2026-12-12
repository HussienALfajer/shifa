// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_rate.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingRate _$BillingRateFromJson(Map<String, dynamic> json) => BillingRate(
  authorName: json['authorName'] as String?,
  baseValue: $enumDecode(_$BillingCurrencyEnumMap, json['base']),
  branchId: json['branchId'] as String?,
  changePct: json['changePct'] as String?,
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  effectiveAt: DateTime.parse(json['effectiveAt'] as String),
  endsBranchOverride: json['endsBranchOverride'] as bool,
  enteredAt: DateTime.parse(json['enteredAt'] as String),
  give: json['give'] as String?,
  id: json['id'] as String,
  note: json['note'] as String?,
  reason: json['reason'] as String?,
  receive: json['receive'] as String?,
  scope: $enumDecode(_$RateScopeEnumMap, json['scope']),
  source: $enumDecode(_$RateSourceEnumMap, json['source']),
);

Map<String, dynamic> _$BillingRateToJson(BillingRate instance) =>
    <String, dynamic>{
      'authorName': instance.authorName,
      'base': instance.baseValue,
      'branchId': instance.branchId,
      'changePct': instance.changePct,
      'currency': instance.currency,
      'effectiveAt': instance.effectiveAt.toIso8601String(),
      'endsBranchOverride': instance.endsBranchOverride,
      'enteredAt': instance.enteredAt.toIso8601String(),
      'give': instance.give,
      'id': instance.id,
      'note': instance.note,
      'reason': instance.reason,
      'receive': instance.receive,
      'scope': instance.scope,
      'source': instance.source,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$RateScopeEnumMap = {
  RateScope.clinic: 'clinic',
  RateScope.branch: 'branch',
};

const _$RateSourceEnumMap = {RateSource.manual: 'manual'};
