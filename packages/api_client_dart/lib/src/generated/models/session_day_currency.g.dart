// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_day_currency.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionDayCurrency _$SessionDayCurrencyFromJson(Map<String, dynamic> json) =>
    SessionDayCurrency(
      closedCount: (json['closedCount'] as num).toInt(),
      closedExpected: Money.fromJson(
        json['closedExpected'] as Map<String, dynamic>,
      ),
      counted: Money.fromJson(json['counted'] as Map<String, dynamic>),
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      difference: Money.fromJson(json['difference'] as Map<String, dynamic>),
      lateValue: Money.fromJson(json['late'] as Map<String, dynamic>),
      openNow: Money.fromJson(json['openNow'] as Map<String, dynamic>),
      safeDeposits: Money.fromJson(
        json['safeDeposits'] as Map<String, dynamic>,
      ),
      sessionCount: (json['sessionCount'] as num).toInt(),
    );

Map<String, dynamic> _$SessionDayCurrencyToJson(SessionDayCurrency instance) =>
    <String, dynamic>{
      'closedCount': instance.closedCount,
      'closedExpected': instance.closedExpected,
      'counted': instance.counted,
      'currency': instance.currency,
      'difference': instance.difference,
      'late': instance.lateValue,
      'openNow': instance.openNow,
      'safeDeposits': instance.safeDeposits,
      'sessionCount': instance.sessionCount,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
