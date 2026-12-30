// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'tooth_charge_how.dart';

part 'applied_tooth_charge.g.dart';

@JsonSerializable()
class AppliedToothCharge {
  const AppliedToothCharge({
    required this.how,
    required this.invoiceId,
    required this.lineId,
    required this.planItemId,
    this.amount,
  });

  factory AppliedToothCharge.fromJson(Map<String, Object?> json) =>
      _$AppliedToothChargeFromJson(json);

  @JsonKey(includeIfNull: false)
  final Money? amount;
  final ToothChargeHow how;
  @JsonKey(includeIfNull: true)
  final String? invoiceId;
  @JsonKey(includeIfNull: true)
  final String? lineId;
  @JsonKey(includeIfNull: true)
  final String? planItemId;

  Map<String, Object?> toJson() => _$AppliedToothChargeToJson(this);
}
