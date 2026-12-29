// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_branch_currencies_input.dart';
import 'billing_cash_unit_input.dart';
import 'billing_expense_category_input.dart';
import 'percent_text.dart';

part 'update_billing_settings_request.g.dart';

@JsonSerializable()
class UpdateBillingSettingsRequest {
  const UpdateBillingSettingsRequest({
    required this.expectVersion,
    this.branches,
    this.cashUnits,
    this.closeThresholdUnits,
    this.confirmChangePct,
    this.discountLimitPct,
    this.expenseCategories,
    this.offerDays,
    this.overrideMaxPct,
    this.staleHours,
    this.sypDisplay,
  });

  factory UpdateBillingSettingsRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateBillingSettingsRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final List<BillingBranchCurrenciesInput>? branches;
  @JsonKey(includeIfNull: false)
  final List<BillingCashUnitInput>? cashUnits;
  @JsonKey(includeIfNull: false)
  final int? closeThresholdUnits;
  @JsonKey(includeIfNull: false)
  final PercentText? confirmChangePct;
  @JsonKey(includeIfNull: false)
  final PercentText? discountLimitPct;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final List<BillingExpenseCategoryInput>? expenseCategories;
  @JsonKey(includeIfNull: false)
  final int? offerDays;
  @JsonKey(includeIfNull: false)
  final PercentText? overrideMaxPct;
  @JsonKey(includeIfNull: false)
  final int? staleHours;
  @JsonKey(includeIfNull: false)
  final bool? sypDisplay;

  Map<String, Object?> toJson() => _$UpdateBillingSettingsRequestToJson(this);
}
