// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'expense_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ExpenseRequest _$ExpenseRequestFromJson(Map<String, dynamic> json) =>
    ExpenseRequest(
      amount: json['amount'] as AmountMinor,
      categoryId: json['categoryId'] as String,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      note: json['note'] as String?,
      photoFileId: json['photoFileId'] as String?,
    );

Map<String, dynamic> _$ExpenseRequestToJson(ExpenseRequest instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'categoryId': instance.categoryId,
      'currency': instance.currency,
      'note': ?instance.note,
      'photoFileId': ?instance.photoFileId,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
