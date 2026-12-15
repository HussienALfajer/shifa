// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_context.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingContext _$BillingContextFromJson(
  Map<String, dynamic> json,
) => BillingContext(
  baseValue: $enumDecode(_$BillingCurrencyEnumMap, json['base']),
  branchId: json['branchId'] as String,
  cashUnits: (json['cashUnits'] as List<dynamic>)
      .map((e) => BillingCashUnit.fromJson(e as Map<String, dynamic>))
      .toList(),
  closeThresholdUnits: (json['closeThresholdUnits'] as num).toInt(),
  confirmChangePct: json['confirmChangePct'] as String,
  discountLimitPct: json['discountLimitPct'] as String,
  enabled: (json['enabled'] as List<dynamic>)
      .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
      .toList(),
  expenseCategories: (json['expenseCategories'] as List<dynamic>)
      .map(
        (e) => BillingExpenseCategoryChoice.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  overrideMaxPct: json['overrideMaxPct'] as String,
  receiptWidth: $enumDecode(_$QueueTicketWidthEnumMap, json['receiptWidth']),
  rounding: $enumDecode(_$BillingRoundingEnumMap, json['rounding']),
  session: json['session'] == null
      ? null
      : BillingOwnSession.fromJson(json['session'] as Map<String, dynamic>),
  staleHours: (json['staleHours'] as num).toInt(),
  sypDisplay: json['sypDisplay'] as bool,
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$BillingContextToJson(BillingContext instance) =>
    <String, dynamic>{
      'base': instance.baseValue,
      'branchId': instance.branchId,
      'cashUnits': instance.cashUnits,
      'closeThresholdUnits': instance.closeThresholdUnits,
      'confirmChangePct': instance.confirmChangePct,
      'discountLimitPct': instance.discountLimitPct,
      'enabled': instance.enabled,
      'expenseCategories': instance.expenseCategories,
      'overrideMaxPct': instance.overrideMaxPct,
      'receiptWidth': instance.receiptWidth,
      'rounding': instance.rounding,
      'session': instance.session,
      'staleHours': instance.staleHours,
      'sypDisplay': instance.sypDisplay,
      'timeZone': instance.timeZone,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$QueueTicketWidthEnumMap = {
  QueueTicketWidth.value58: '58',
  QueueTicketWidth.value80: '80',
};

const _$BillingRoundingEnumMap = {
  BillingRounding.nearestPatientFavour: 'nearest_patient_favour',
};
