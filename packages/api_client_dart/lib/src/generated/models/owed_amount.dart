// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'equivalents.dart';
import 'money.dart';

part 'owed_amount.g.dart';

@JsonSerializable()
class OwedAmount {
  const OwedAmount({required this.amount, required this.equivalents});

  factory OwedAmount.fromJson(Map<String, Object?> json) =>
      _$OwedAmountFromJson(json);

  final Money amount;
  final Equivalents equivalents;

  Map<String, Object?> toJson() => _$OwedAmountToJson(this);
}
