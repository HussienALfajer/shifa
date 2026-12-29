// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_base.dart';
import 'billing_branch_currencies.dart';
import 'billing_cash_unit.dart';
import 'billing_expense_category.dart';
import 'billing_rounding.dart';

part 'billing_settings.g.dart';

@JsonSerializable()
class BillingSettings {
  const BillingSettings({
    required this.baseValue,
    required this.branches,
    required this.cashUnits,
    required this.closeThresholdUnits,
    required this.confirmChangePct,
    required this.discountLimitPct,
    required this.expenseCategories,
    required this.offerDays,
    required this.overrideMaxPct,
    required this.rounding,
    required this.staleHours,
    required this.sypDisplay,
    required this.updatedAt,
    required this.updatedByName,
    required this.version,
  });

  factory BillingSettings.fromJson(Map<String, Object?> json) =>
      _$BillingSettingsFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `base`.
  @JsonKey(name: 'base')
  final BillingBase baseValue;
  final List<BillingBranchCurrencies> branches;
  final List<BillingCashUnit> cashUnits;
  final int closeThresholdUnits;
  final String confirmChangePct;
  final String discountLimitPct;
  final List<BillingExpenseCategory> expenseCategories;
  final int offerDays;
  final String overrideMaxPct;
  final BillingRounding rounding;
  final int staleHours;
  final bool sypDisplay;
  @JsonKey(includeIfNull: true)
  final DateTime? updatedAt;
  @JsonKey(includeIfNull: true)
  final String? updatedByName;
  final int version;

  Map<String, Object?> toJson() => _$BillingSettingsToJson(this);
}
