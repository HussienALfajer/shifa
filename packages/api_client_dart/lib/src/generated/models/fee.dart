// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'fee_kind.dart';
import 'minor_units.dart';

part 'fee.g.dart';

@JsonSerializable()
class Fee {
  const Fee({required this.kind, this.amount, this.currency, this.name});

  factory Fee.fromJson(Map<String, Object?> json) => _$FeeFromJson(json);

  @JsonKey(includeIfNull: false)
  final MinorUnits? amount;
  @JsonKey(includeIfNull: false)
  final BillingCurrency? currency;
  final FeeKind kind;
  @JsonKey(includeIfNull: false)
  final String? name;

  Map<String, Object?> toJson() => _$FeeToJson(this);
}
