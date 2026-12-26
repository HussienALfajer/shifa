// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';
import 'billing_currency.dart';

part 'expense_request.g.dart';

@JsonSerializable()
class ExpenseRequest {
  const ExpenseRequest({
    required this.amount,
    required this.categoryId,
    required this.commandId,
    required this.currency,
    required this.deviceTime,
    this.note,
    this.photoFileId,
  });

  factory ExpenseRequest.fromJson(Map<String, Object?> json) =>
      _$ExpenseRequestFromJson(json);

  final AmountMinor amount;
  final String categoryId;
  final String commandId;
  final BillingCurrency currency;
  final DateTime deviceTime;
  @JsonKey(includeIfNull: false)
  final String? note;
  @JsonKey(includeIfNull: false)
  final String? photoFileId;

  Map<String, Object?> toJson() => _$ExpenseRequestToJson(this);
}
