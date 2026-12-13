// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'refund_cap.g.dart';

@JsonSerializable()
class RefundCap {
  const RefundCap({required this.baseValue, required this.perCurrency});

  factory RefundCap.fromJson(Map<String, Object?> json) =>
      _$RefundCapFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `base`.
  @JsonKey(name: 'base')
  final Money baseValue;
  final List<Money> perCurrency;

  Map<String, Object?> toJson() => _$RefundCapToJson(this);
}
