// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_billing_settings_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateBillingSettingsRequest _$UpdateBillingSettingsRequestFromJson(
  Map<String, dynamic> json,
) => UpdateBillingSettingsRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  branches: (json['branches'] as List<dynamic>?)
      ?.map(
        (e) => BillingBranchCurrenciesInput.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  cashUnits: (json['cashUnits'] as List<dynamic>?)
      ?.map((e) => BillingCashUnitInput.fromJson(e as Map<String, dynamic>))
      .toList(),
  closeThresholdUnits: (json['closeThresholdUnits'] as num?)?.toInt(),
  confirmChangePct: json['confirmChangePct'] as PercentText?,
  discountLimitPct: json['discountLimitPct'] as PercentText?,
  expenseCategories: (json['expenseCategories'] as List<dynamic>?)
      ?.map(
        (e) => BillingExpenseCategoryInput.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  offerDays: (json['offerDays'] as num?)?.toInt(),
  overrideMaxPct: json['overrideMaxPct'] as PercentText?,
  staleHours: (json['staleHours'] as num?)?.toInt(),
  sypDisplay: json['sypDisplay'] as bool?,
);

Map<String, dynamic> _$UpdateBillingSettingsRequestToJson(
  UpdateBillingSettingsRequest instance,
) => <String, dynamic>{
  'branches': ?instance.branches,
  'cashUnits': ?instance.cashUnits,
  'closeThresholdUnits': ?instance.closeThresholdUnits,
  'confirmChangePct': ?instance.confirmChangePct,
  'discountLimitPct': ?instance.discountLimitPct,
  'expectVersion': instance.expectVersion,
  'expenseCategories': ?instance.expenseCategories,
  'offerDays': ?instance.offerDays,
  'overrideMaxPct': ?instance.overrideMaxPct,
  'staleHours': ?instance.staleHours,
  'sypDisplay': ?instance.sypDisplay,
};
