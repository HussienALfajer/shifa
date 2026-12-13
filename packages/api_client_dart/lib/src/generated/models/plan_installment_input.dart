// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'plan_installment_input.g.dart';

@JsonSerializable()
class PlanInstallmentInput {
  const PlanInstallmentInput({required this.amount, required this.dueDate});

  factory PlanInstallmentInput.fromJson(Map<String, Object?> json) =>
      _$PlanInstallmentInputFromJson(json);

  final String amount;
  final String dueDate;

  Map<String, Object?> toJson() => _$PlanInstallmentInputToJson(this);
}
