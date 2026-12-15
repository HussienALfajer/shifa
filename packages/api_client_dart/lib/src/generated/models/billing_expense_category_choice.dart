// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'billing_expense_category_choice.g.dart';

@JsonSerializable()
class BillingExpenseCategoryChoice {
  const BillingExpenseCategoryChoice({required this.id, required this.label});

  factory BillingExpenseCategoryChoice.fromJson(Map<String, Object?> json) =>
      _$BillingExpenseCategoryChoiceFromJson(json);

  final String id;
  final String label;

  Map<String, Object?> toJson() => _$BillingExpenseCategoryChoiceToJson(this);
}
