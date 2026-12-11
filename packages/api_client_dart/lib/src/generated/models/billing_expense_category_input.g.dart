// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_expense_category_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingExpenseCategoryInput _$BillingExpenseCategoryInputFromJson(
  Map<String, dynamic> json,
) => BillingExpenseCategoryInput(
  archived: json['archived'] as bool,
  label: json['label'] as String,
  id: json['id'] as String?,
);

Map<String, dynamic> _$BillingExpenseCategoryInputToJson(
  BillingExpenseCategoryInput instance,
) => <String, dynamic>{
  'archived': instance.archived,
  'id': ?instance.id,
  'label': instance.label,
};
