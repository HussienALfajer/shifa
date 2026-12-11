// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_expense_category.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingExpenseCategory _$BillingExpenseCategoryFromJson(
  Map<String, dynamic> json,
) => BillingExpenseCategory(
  archived: json['archived'] as bool,
  id: json['id'] as String,
  label: json['label'] as String,
  useCount: (json['useCount'] as num).toInt(),
);

Map<String, dynamic> _$BillingExpenseCategoryToJson(
  BillingExpenseCategory instance,
) => <String, dynamic>{
  'archived': instance.archived,
  'id': instance.id,
  'label': instance.label,
  'useCount': instance.useCount,
};
