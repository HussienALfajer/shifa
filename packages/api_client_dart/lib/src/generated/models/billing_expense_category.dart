// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'billing_expense_category.g.dart';

@JsonSerializable()
class BillingExpenseCategory {
  const BillingExpenseCategory({
    required this.archived,
    required this.id,
    required this.label,
    required this.useCount,
  });

  factory BillingExpenseCategory.fromJson(Map<String, Object?> json) =>
      _$BillingExpenseCategoryFromJson(json);

  final bool archived;
  final String id;
  final String label;
  final int useCount;

  Map<String, Object?> toJson() => _$BillingExpenseCategoryToJson(this);
}
