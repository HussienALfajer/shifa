// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingSettings _$BillingSettingsFromJson(
  Map<String, dynamic> json,
) => BillingSettings(
  baseValue: BillingBase.fromJson(json['base'] as Map<String, dynamic>),
  branches: (json['branches'] as List<dynamic>)
      .map((e) => BillingBranchCurrencies.fromJson(e as Map<String, dynamic>))
      .toList(),
  cashUnits: (json['cashUnits'] as List<dynamic>)
      .map((e) => BillingCashUnit.fromJson(e as Map<String, dynamic>))
      .toList(),
  closeThresholdUnits: (json['closeThresholdUnits'] as num).toInt(),
  confirmChangePct: json['confirmChangePct'] as String,
  discountLimitPct: json['discountLimitPct'] as String,
  expenseCategories: (json['expenseCategories'] as List<dynamic>)
      .map((e) => BillingExpenseCategory.fromJson(e as Map<String, dynamic>))
      .toList(),
  offerDays: (json['offerDays'] as num).toInt(),
  overrideMaxPct: json['overrideMaxPct'] as String,
  rounding: $enumDecode(_$BillingRoundingEnumMap, json['rounding']),
  staleHours: (json['staleHours'] as num).toInt(),
  sypDisplay: json['sypDisplay'] as bool,
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  updatedByName: json['updatedByName'] as String?,
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$BillingSettingsToJson(BillingSettings instance) =>
    <String, dynamic>{
      'base': instance.baseValue,
      'branches': instance.branches,
      'cashUnits': instance.cashUnits,
      'closeThresholdUnits': instance.closeThresholdUnits,
      'confirmChangePct': instance.confirmChangePct,
      'discountLimitPct': instance.discountLimitPct,
      'expenseCategories': instance.expenseCategories,
      'offerDays': instance.offerDays,
      'overrideMaxPct': instance.overrideMaxPct,
      'rounding': instance.rounding,
      'staleHours': instance.staleHours,
      'sypDisplay': instance.sypDisplay,
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'updatedByName': instance.updatedByName,
      'version': instance.version,
    };

const _$BillingRoundingEnumMap = {
  BillingRounding.nearestPatientFavour: 'nearest_patient_favour',
};
