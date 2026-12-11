// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'billing_expense_category_input.g.dart';

@JsonSerializable()
class BillingExpenseCategoryInput {
  const BillingExpenseCategoryInput({
    required this.archived,
    required this.label,
    this.id,
  });

  factory BillingExpenseCategoryInput.fromJson(Map<String, Object?> json) =>
      _$BillingExpenseCategoryInputFromJson(json);

  final bool archived;
  @JsonKey(includeIfNull: false)
  final String? id;
  final String label;

  Map<String, Object?> toJson() => _$BillingExpenseCategoryInputToJson(this);
}
