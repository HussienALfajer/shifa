// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';
import 'billing_currency.dart';
import 'count_note_input.dart';

part 'count_currency_input.g.dart';

@JsonSerializable()
class CountCurrencyInput {
  const CountCurrencyInput({required this.currency, this.amount, this.notes});

  factory CountCurrencyInput.fromJson(Map<String, Object?> json) =>
      _$CountCurrencyInputFromJson(json);

  @JsonKey(includeIfNull: false)
  final AmountMinor? amount;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: false)
  final List<CountNoteInput>? notes;

  Map<String, Object?> toJson() => _$CountCurrencyInputToJson(this);
}
