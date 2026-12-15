// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_cash_unit.dart';
import 'billing_currency.dart';
import 'billing_expense_category_choice.dart';
import 'billing_own_session.dart';
import 'billing_rounding.dart';
import 'queue_ticket_width.dart';

part 'billing_context.g.dart';

@JsonSerializable()
class BillingContext {
  const BillingContext({
    required this.baseValue,
    required this.branchId,
    required this.cashUnits,
    required this.closeThresholdUnits,
    required this.confirmChangePct,
    required this.discountLimitPct,
    required this.enabled,
    required this.expenseCategories,
    required this.overrideMaxPct,
    required this.receiptWidth,
    required this.rounding,
    required this.session,
    required this.staleHours,
    required this.sypDisplay,
    required this.timeZone,
  });

  factory BillingContext.fromJson(Map<String, Object?> json) =>
      _$BillingContextFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `base`.
  @JsonKey(name: 'base')
  final BillingCurrency baseValue;
  final String branchId;
  final List<BillingCashUnit> cashUnits;
  final int closeThresholdUnits;
  final String confirmChangePct;
  final String discountLimitPct;
  final List<BillingCurrency> enabled;
  final List<BillingExpenseCategoryChoice> expenseCategories;
  final String overrideMaxPct;
  final QueueTicketWidth receiptWidth;
  final BillingRounding rounding;
  @JsonKey(includeIfNull: true)
  final BillingOwnSession? session;
  final int staleHours;
  final bool sypDisplay;
  final String timeZone;

  Map<String, Object?> toJson() => _$BillingContextToJson(this);
}
