// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'overdue_amount.g.dart';

@JsonSerializable()
class OverdueAmount {
  const OverdueAmount({required this.amount, required this.since});

  factory OverdueAmount.fromJson(Map<String, Object?> json) =>
      _$OverdueAmountFromJson(json);

  final Money amount;
  final String since;

  Map<String, Object?> toJson() => _$OverdueAmountToJson(this);
}
