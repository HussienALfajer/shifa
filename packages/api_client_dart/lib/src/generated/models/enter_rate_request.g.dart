// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'enter_rate_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EnterRateRequest _$EnterRateRequestFromJson(Map<String, dynamic> json) =>
    EnterRateRequest(
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      scope: $enumDecode(_$RateScopeEnumMap, json['scope']),
      branchId: json['branchId'] as String?,
      confirmLargeChange: json['confirmLargeChange'] as bool?,
      effectiveAt: json['effectiveAt'] == null
          ? null
          : DateTime.parse(json['effectiveAt'] as String),
      endsBranchOverride: json['endsBranchOverride'] as bool?,
      give: json['give'] as RateText?,
      note: json['note'] as String?,
      reason: json['reason'] as String?,
      receive: json['receive'] as RateText?,
    );

Map<String, dynamic> _$EnterRateRequestToJson(EnterRateRequest instance) =>
    <String, dynamic>{
      'branchId': ?instance.branchId,
      'confirmLargeChange': ?instance.confirmLargeChange,
      'currency': instance.currency,
      'effectiveAt': ?instance.effectiveAt?.toIso8601String(),
      'endsBranchOverride': ?instance.endsBranchOverride,
      'give': ?instance.give,
      'note': ?instance.note,
      'reason': ?instance.reason,
      'receive': ?instance.receive,
      'scope': instance.scope,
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
