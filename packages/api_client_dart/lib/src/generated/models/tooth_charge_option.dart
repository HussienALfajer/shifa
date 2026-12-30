// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'tooth_number.dart';

part 'tooth_charge_option.g.dart';

@JsonSerializable()
class ToothChargeOption {
  const ToothChargeOption({
    required this.accepted,
    required this.count,
    required this.inAgreement,
    required this.name,
    required this.planItemId,
    required this.planName,
    required this.planned,
    required this.serviceId,
    required this.teeth,
    this.amount,
    this.unitPrice,
  });

  factory ToothChargeOption.fromJson(Map<String, Object?> json) =>
      _$ToothChargeOptionFromJson(json);

  @JsonKey(includeIfNull: true)
  final bool? accepted;
  @JsonKey(includeIfNull: false)
  final Money? amount;
  final int count;
  final bool inAgreement;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? planItemId;
  @JsonKey(includeIfNull: true)
  final String? planName;
  @JsonKey(includeIfNull: true)
  final int? planned;
  final String serviceId;
  final List<ToothNumber> teeth;
  @JsonKey(includeIfNull: false)
  final Money? unitPrice;

  Map<String, Object?> toJson() => _$ToothChargeOptionToJson(this);
}
